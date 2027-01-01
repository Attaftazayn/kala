#[cfg(windows)]
pub(crate) fn recognize_bitmap(bitmap: &windows::Graphics::Imaging::SoftwareBitmap) -> Result<String, String> {
    use windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap};
    use windows::Media::Ocr::OcrEngine;

    let engine = OcrEngine::TryCreateFromUserProfileLanguages()
        .map_err(|e| format!("Windows OCR engine unavailable: {e}. Check Windows Settings → Language packs."))?;

    let ready = if bitmap.BitmapPixelFormat().ok() == Some(BitmapPixelFormat::Bgra8) {
        bitmap.clone()
    } else {
        SoftwareBitmap::Convert(bitmap, BitmapPixelFormat::Bgra8)
            .map_err(|e| format!("Bitmap conversion failed: {e}"))?
    };

    let result = engine
        .RecognizeAsync(&ready)
        .and_then(|op| op.get())
        .map_err(|e| format!("OCR recognition failed: {e}"))?;

    let mut out_lines = Vec::new();
    if let Ok(lines) = result.Lines() {
        for line in lines {
            if let Ok(txt) = line.Text() {
                let s = txt.to_string();
                if !s.is_empty() {
                    out_lines.push(s);
                }
            }
        }
    }
    if out_lines.is_empty() {
        let fallback = result.Text().map(|t| t.to_string()).unwrap_or_default();
        return Ok(fallback.trim().to_string());
    }
    Ok(out_lines.join("\n").trim().to_string())
}

#[cfg(windows)]
pub fn ocr_screen_region(x: i32, y: i32, w: i32, h: i32) -> Result<String, String> {
    use windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap};
    use windows::Storage::Streams::DataWriter;
    use windows::Win32::Graphics::Gdi::{
        BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC,
        GetDIBits, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
        SRCCOPY,
    };

    if w < 8 || h < 8 {
        return Err("Selected area is too small.".into());
    }
    if w > 8000 || h > 8000 {
        return Err("Selected area is too large.".into());
    }

    let mut bgra = vec![0u8; (w as usize) * (h as usize) * 4];
    unsafe {
        let hdc_screen = GetDC(None);
        if hdc_screen.is_invalid() {
            return Err("Failed to acquire screen DC.".into());
        }
        let hdc_mem = CreateCompatibleDC(Some(hdc_screen));
        if hdc_mem.is_invalid() {
            ReleaseDC(None, hdc_screen);
            return Err("Failed to create memory DC.".into());
        }
        let hbm = CreateCompatibleBitmap(hdc_screen, w, h);
        if hbm.is_invalid() {
            let _ = DeleteDC(hdc_mem);
            ReleaseDC(None, hdc_screen);
            return Err("Failed to create capture bitmap.".into());
        }
        let old = SelectObject(hdc_mem, hbm.into());
        let blt_ok = BitBlt(hdc_mem, 0, 0, w, h, Some(hdc_screen), x, y, SRCCOPY).is_ok();

        let mut bmi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w,
                biHeight: -h, // top-down DIB so rows match SoftwareBitmap layout
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };

        let copied = if blt_ok {
            GetDIBits(
                hdc_mem,
                hbm,
                0,
                h as u32,
                Some(bgra.as_mut_ptr() as *mut _),
                &mut bmi,
                DIB_RGB_COLORS,
            )
        } else {
            0
        };

        let _ = SelectObject(hdc_mem, old);
        let _ = DeleteObject(hbm.into());
        let _ = DeleteDC(hdc_mem);
        ReleaseDC(None, hdc_screen);

        if copied == 0 {
            return Err("Screen capture failed.".into());
        }
    }

    // Ensure alpha channel is opaque so Windows OCR reads every pixel reliably
    for px in bgra.chunks_exact_mut(4) {
        px[3] = 255;
    }

    let writer = DataWriter::new().map_err(|e| format!("DataWriter init failed: {e}"))?;
    writer
        .WriteBytes(&bgra)
        .map_err(|e| format!("WriteBytes failed: {e}"))?;
    let buffer = writer
        .DetachBuffer()
        .map_err(|e| format!("DetachBuffer failed: {e}"))?;
    let bitmap = SoftwareBitmap::CreateCopyFromBuffer(&buffer, BitmapPixelFormat::Bgra8, w, h)
        .map_err(|e| format!("SoftwareBitmap creation failed: {e}"))?;

    recognize_bitmap(&bitmap)
}

#[cfg(windows)]
pub fn ocr_image_base64(raw: &str) -> Result<String, String> {
    use base64::Engine;
    use windows::Graphics::Imaging::BitmapDecoder;
    use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};

    let b64 = match raw.split_once(";base64,") {
        Some((_, rest)) => rest,
        None => raw,
    };
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(b64.trim())
        .map_err(|e| format!("Invalid image encoding: {e}"))?;

    let stream = InMemoryRandomAccessStream::new().map_err(|e| format!("Stream init failed: {e}"))?;
    let writer = DataWriter::CreateDataWriter(&stream).map_err(|e| format!("Writer failed: {e}"))?;
    writer.WriteBytes(&bytes).map_err(|e| format!("WriteBytes failed: {e}"))?;
    writer
        .StoreAsync()
        .and_then(|op| op.get())
        .map_err(|e| format!("StoreAsync failed: {e}"))?;
    writer
        .FlushAsync()
        .and_then(|op| op.get())
        .map_err(|e| format!("FlushAsync failed: {e}"))?;
    let _ = writer.DetachStream();
    stream.Seek(0).map_err(|e| format!("Seek failed: {e}"))?;

    let decoder = BitmapDecoder::CreateAsync(&stream)
        .and_then(|op| op.get())
        .map_err(|e| format!("Image decode failed: {e}"))?;
    let bitmap = decoder
        .GetSoftwareBitmapAsync()
        .and_then(|op| op.get())
        .map_err(|e| format!("Bitmap read failed: {e}"))?;

    recognize_bitmap(&bitmap)
}

#[cfg(not(windows))]
pub fn ocr_screen_region(_x: i32, _y: i32, _w: i32, _h: i32) -> Result<String, String> {
    Err("Windows OCR is only available on Windows.".into())
}

#[cfg(not(windows))]
pub fn ocr_image_base64(_raw: &str) -> Result<String, String> {
    Err("Windows OCR is only available on Windows.".into())
}
