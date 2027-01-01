use base64::Engine;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

fn decode_b64(raw: &str) -> Result<Vec<u8>, String> {
    let trimmed = match raw.split_once(";base64,") {
        Some((_, rest)) => rest,
        None => raw,
    };
    base64::engine::general_purpose::STANDARD
        .decode(trimmed.trim())
        .map_err(|e| format!("Invalid base64 payload: {e}"))
}

fn downloads_out_dir() -> Result<PathBuf, String> {
    let home = std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
        .ok_or_else(|| "User home directory unavailable".to_string())?;
    let dir = home.join("Downloads").join("Kala Converted");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed creating output folder: {e}"))?;
    Ok(dir)
}

fn sanitize_filename(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| {
            if matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') || c.is_control() {
                '_'
            } else {
                c
            }
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        "converted_file".to_string()
    } else {
        trimmed.to_string()
    }
}

fn unique_output_path(dir: &Path, filename: &str) -> PathBuf {
    let safe = sanitize_filename(filename);
    let candidate = dir.join(&safe);
    if !candidate.exists() {
        return candidate;
    }
    let path = Path::new(&safe);
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("converted");
    let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
    for i in 1..1000 {
        let next_name = if ext.is_empty() {
            format!("{stem} ({i})")
        } else {
            format!("{stem} ({i}).{ext}")
        };
        let next = dir.join(next_name);
        if !next.exists() {
            return next;
        }
    }
    dir.join(format!("{stem}_{}", std::process::id()))
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReadFileResult {
    pub name: String,
    pub size: u64,
    pub mime: String,
    pub base64: String,
}

pub fn read_file_base64(path: &str) -> Result<ReadFileResult, String> {
    let p = Path::new(path);
    if !p.exists() || !p.is_file() {
        return Err("Dropped file not found on disk.".into());
    }
    let meta = std::fs::metadata(p).map_err(|e| format!("Failed reading file metadata: {e}"))?;
    const MAX_BYTES: u64 = 60 * 1024 * 1024;
    if meta.len() > MAX_BYTES {
        return Err("File exceeds 60 MB direct read limit.".into());
    }
    let bytes = std::fs::read(p).map_err(|e| format!("Failed reading file: {e}"))?;
    let name = p
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("file")
        .to_string();
    let ext = p
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let mime = match ext.as_str() {
        "pdf" => "application/pdf",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        "gif" => "image/gif",
        "svg" => "image/svg+xml",
        "json" => "application/json",
        "csv" => "text/csv",
        "tsv" => "text/tab-separated-values",
        "md" | "markdown" => "text/markdown",
        "html" | "htm" => "text/html",
        "xml" => "application/xml",
        "yaml" | "yml" => "text/yaml",
        "txt" | "log" => "text/plain",
        _ => "application/octet-stream",
    }
    .to_string();
    Ok(ReadFileResult {
        name,
        size: meta.len(),
        mime,
        base64: base64::engine::general_purpose::STANDARD.encode(bytes),
    })
}

pub fn save_converted_file(filename: &str, base64_data: &str) -> Result<String, String> {
    let bytes = decode_b64(base64_data)?;
    let dir = downloads_out_dir()?;
    let target = unique_output_path(&dir, filename);
    std::fs::write(&target, bytes).map_err(|e| format!("Failed saving file: {e}"))?;
    Ok(target.to_string_lossy().to_string())
}

pub fn reveal_file(path: &str) -> Result<(), String> {
    let p = Path::new(path);
    if !p.exists() {
        return Err("File no longer exists.".into());
    }
    #[cfg(windows)]
    {
        Command::new("explorer.exe")
            .arg(format!("/select,{}", path))
            .spawn()
            .map_err(|e| format!("Failed opening Explorer: {e}"))?;
        return Ok(());
    }
    #[cfg(not(windows))]
    {
        Err("Only supported on Windows".into())
    }
}

pub fn open_file(path: &str) -> Result<(), String> {
    let p = Path::new(path);
    if !p.exists() {
        return Err("File no longer exists.".into());
    }
    #[cfg(windows)]
    {
        Command::new("explorer.exe")
            .arg(path)
            .spawn()
            .map_err(|e| format!("Failed opening file: {e}"))?;
        return Ok(());
    }
    #[cfg(not(windows))]
    {
        Err("Only supported on Windows".into())
    }
}

pub fn find_ffmpeg() -> Option<String> {
    let mut candidates = vec!["ffmpeg.exe".to_string(), "ffmpeg".to_string()];
    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
        let p = PathBuf::from(local)
            .join("Microsoft")
            .join("WinGet")
            .join("Links")
            .join("ffmpeg.exe");
        if p.exists() {
            candidates.insert(0, p.to_string_lossy().to_string());
        }
    }
    for bin in candidates {
        let mut cmd = Command::new(&bin);
        cmd.arg("-version")
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        #[cfg(windows)]
        cmd.creation_flags(CREATE_NO_WINDOW);
        if let Ok(status) = cmd.status() {
            if status.success() {
                return Some(bin);
            }
        }
    }
    None
}

pub fn convert_media_path(input_path: &str, target_ext: &str, out_stem: Option<&str>) -> Result<String, String> {
    let ffmpeg = find_ffmpeg()
        .ok_or_else(|| "ffmpeg not found. Install with: winget install Gyan.FFmpeg".to_string())?;
    let src = Path::new(input_path);
    if !src.exists() {
        return Err("Input file not found on disk.".into());
    }
    let ext = target_ext.trim().trim_start_matches('.').to_ascii_lowercase();
    let stem = out_stem
        .filter(|s| !s.trim().is_empty())
        .map(|s| sanitize_filename(s))
        .unwrap_or_else(|| {
            src.file_stem()
                .and_then(|s| s.to_str())
                .map(sanitize_filename)
                .unwrap_or_else(|| "converted".to_string())
        });

    let dir = downloads_out_dir()?;
    let out_path = unique_output_path(&dir, &format!("{stem}.{ext}"));

    let mut cmd = Command::new(&ffmpeg);
    cmd.args(["-hide_banner", "-loglevel", "error", "-y", "-i", input_path]);

    match ext.as_str() {
        "mp3" => { cmd.args(["-vn", "-c:a", "libmp3lame", "-q:a", "2"]); }
        "wav" => { cmd.args(["-vn", "-c:a", "pcm_s16le"]); }
        "flac" => { cmd.args(["-vn", "-c:a", "flac"]); }
        "m4a" | "aac" => { cmd.args(["-vn", "-c:a", "aac", "-b:a", "192k"]); }
        "ogg" => { cmd.args(["-vn", "-c:a", "libvorbis", "-q:a", "5"]); }
        "opus" => { cmd.args(["-vn", "-c:a", "libopus", "-b:a", "128k"]); }
        "mp4" => { cmd.args(["-c:v", "libx264", "-preset", "fast", "-crf", "23", "-c:a", "aac", "-movflags", "+faststart"]); }
        "mkv" => { cmd.args(["-c:v", "libx264", "-preset", "fast", "-crf", "23", "-c:a", "aac"]); }
        "mov" => { cmd.args(["-c:v", "libx264", "-preset", "fast", "-crf", "23", "-c:a", "aac"]); }
        "webm" => { cmd.args(["-c:v", "libvpx-vp9", "-crf", "32", "-b:v", "0", "-c:a", "libopus"]); }
        "gif" => { cmd.args(["-vf", "fps=12,scale=640:-1:flags=lanczos", "-loop", "0"]); }
        _ => return Err(format!("Unsupported media output format: .{ext}")),
    }

    cmd.arg(&out_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let out = cmd
        .output()
        .map_err(|e| format!("Failed starting ffmpeg: {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        let _ = std::fs::remove_file(&out_path);
        return Err(if err.is_empty() {
            "ffmpeg conversion failed.".into()
        } else {
            err
        });
    }
    Ok(out_path.to_string_lossy().to_string())
}

pub fn convert_media_base64(
    input_b64: &str,
    src_ext: &str,
    target_ext: &str,
    stem: &str,
) -> Result<String, String> {
    let bytes = decode_b64(input_b64)?;
    let safe_src_ext = src_ext
        .trim()
        .trim_start_matches('.')
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect::<String>();
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let tmp_path = std::env::temp_dir().join(format!(
        "kala_conv_{}_{}.{}",
        std::process::id(),
        nanos,
        if safe_src_ext.is_empty() { "bin" } else { &safe_src_ext }
    ));
    std::fs::write(&tmp_path, bytes).map_err(|e| format!("Failed writing temp input: {e}"))?;
    let res = convert_media_path(&tmp_path.to_string_lossy(), target_ext, Some(stem));
    let _ = std::fs::remove_file(&tmp_path);
    res
}

#[cfg(windows)]
fn load_pdf_doc(bytes: &[u8]) -> Result<windows::Data::Pdf::PdfDocument, String> {
    use windows::Data::Pdf::PdfDocument;
    use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};

    let stream = InMemoryRandomAccessStream::new().map_err(|e| format!("Stream init failed: {e}"))?;
    let writer = DataWriter::CreateDataWriter(&stream).map_err(|e| format!("DataWriter failed: {e}"))?;
    writer.WriteBytes(bytes).map_err(|e| format!("WriteBytes failed: {e}"))?;
    writer.StoreAsync().and_then(|o| o.get()).map_err(|e| format!("StoreAsync failed: {e}"))?;
    writer.FlushAsync().and_then(|o| o.get()).map_err(|e| format!("FlushAsync failed: {e}"))?;
    let _ = writer.DetachStream();
    stream.Seek(0).map_err(|e| format!("Seek failed: {e}"))?;

    PdfDocument::LoadFromStreamAsync(&stream)
        .and_then(|op| op.get())
        .map_err(|e| format!("Failed opening PDF (encrypted or corrupt): {e}"))
}

#[cfg(windows)]
fn render_page_png_bytes(doc: &windows::Data::Pdf::PdfDocument, page_index: u32, max_width: u32) -> Result<Vec<u8>, String> {
    use windows::Data::Pdf::PdfPageRenderOptions;
    use windows::Storage::Streams::{DataReader, InMemoryRandomAccessStream};
    use windows::UI::Color;

    let page = doc
        .GetPage(page_index)
        .map_err(|e| format!("Failed loading PDF page {}: {e}", page_index + 1))?;
    let size = page.Size().map_err(|e| format!("Failed reading page size: {e}"))?;
    let natural_w = size.Width.max(1.0) as u32;
    let target_w = if max_width > 0 {
        max_width.min(3200).max(320)
    } else {
        (natural_w * 2).clamp(960, 2400)
    };

    let opts = PdfPageRenderOptions::new().map_err(|e| format!("Render options init failed: {e}"))?;
    let _ = opts.SetDestinationWidth(target_w);
    let _ = opts.SetBackgroundColor(Color { A: 255, R: 255, G: 255, B: 255 });

    let out_stream = InMemoryRandomAccessStream::new().map_err(|e| format!("Output stream failed: {e}"))?;
    page.RenderWithOptionsToStreamAsync(&out_stream, &opts)
        .and_then(|op| op.get())
        .map_err(|e| format!("PDF page render failed: {e}"))?;
    out_stream.Seek(0).map_err(|e| format!("Seek failed: {e}"))?;
    let len = out_stream.Size().map_err(|e| format!("Size read failed: {e}"))?;
    if len == 0 {
        return Err("Rendered PDF page is empty.".into());
    }
    let input = out_stream.GetInputStreamAt(0).map_err(|e| format!("Input stream failed: {e}"))?;
    let reader = DataReader::CreateDataReader(&input).map_err(|e| format!("Reader init failed: {e}"))?;
    reader.LoadAsync(len as u32).and_then(|o| o.get()).map_err(|e| format!("Read load failed: {e}"))?;
    let mut png = vec![0u8; len as usize];
    reader.ReadBytes(&mut png).map_err(|e| format!("ReadBytes failed: {e}"))?;
    Ok(png)
}

#[cfg(windows)]
pub fn pdf_page_count(pdf_b64: &str) -> Result<u32, String> {
    let bytes = decode_b64(pdf_b64)?;
    let doc = load_pdf_doc(&bytes)?;
    doc.PageCount().map_err(|e| format!("Failed reading PDF page count: {e}"))
}

#[cfg(windows)]
pub fn pdf_render_page_png_base64(pdf_b64: &str, page_index: u32, max_width: u32) -> Result<String, String> {
    let bytes = decode_b64(pdf_b64)?;
    let doc = load_pdf_doc(&bytes)?;
    let png = render_page_png_bytes(&doc, page_index, max_width)?;
    Ok(format!(
        "data:image/png;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(png)
    ))
}

#[cfg(windows)]
pub fn pdf_to_ocr_text(pdf_b64: &str, max_pages: u32) -> Result<String, String> {
    use windows::Graphics::Imaging::BitmapDecoder;
    use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};

    let bytes = decode_b64(pdf_b64)?;
    let doc = load_pdf_doc(&bytes)?;
    let total = doc.PageCount().map_err(|e| format!("PageCount failed: {e}"))?;
    let count = total.min(max_pages.clamp(1, 20));
    let mut sections = Vec::with_capacity(count as usize);

    for idx in 0..count {
        let png = render_page_png_bytes(&doc, idx, 1600)?;
        let stream = InMemoryRandomAccessStream::new().map_err(|e| format!("Stream failed: {e}"))?;
        let writer = DataWriter::CreateDataWriter(&stream).map_err(|e| format!("Writer failed: {e}"))?;
        writer.WriteBytes(&png).map_err(|e| format!("WriteBytes failed: {e}"))?;
        writer.StoreAsync().and_then(|o| o.get()).map_err(|e| format!("StoreAsync failed: {e}"))?;
        writer.FlushAsync().and_then(|o| o.get()).map_err(|e| format!("FlushAsync failed: {e}"))?;
        let _ = writer.DetachStream();
        stream.Seek(0).map_err(|e| format!("Seek failed: {e}"))?;

        let decoder = BitmapDecoder::CreateAsync(&stream)
            .and_then(|op| op.get())
            .map_err(|e| format!("BitmapDecoder failed: {e}"))?;
        let bitmap = decoder
            .GetSoftwareBitmapAsync()
            .and_then(|op| op.get())
            .map_err(|e| format!("SoftwareBitmap failed: {e}"))?;
        let text = crate::ocr::recognize_bitmap(&bitmap)?;
        if count > 1 {
            sections.push(format!("--- Page {} ---\n{}", idx + 1, text));
        } else {
            sections.push(text);
        }
    }

    if total > count {
        sections.push(format!("\n[Note: Extracted first {count} of {total} pages.]"));
    }
    Ok(sections.join("\n\n").trim().to_string())
}

#[cfg(not(windows))]
pub fn pdf_page_count(_pdf_b64: &str) -> Result<u32, String> {
    Err("PDF rendering requires Windows.".into())
}

#[cfg(not(windows))]
pub fn pdf_render_page_png_base64(_pdf_b64: &str, _page_index: u32, _max_width: u32) -> Result<String, String> {
    Err("PDF rendering requires Windows.".into())
}

#[cfg(not(windows))]
pub fn pdf_to_ocr_text(_pdf_b64: &str, _max_pages: u32) -> Result<String, String> {
    Err("PDF OCR requires Windows.".into())
}
