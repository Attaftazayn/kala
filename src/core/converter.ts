import { isTauriRuntime, kalaBridge } from './bridge';

export type FileCategory =
  | 'pdf'
  | 'image'
  | 'docx'
  | 'pptx'
  | 'xlsx'
  | 'md'
  | 'html'
  | 'text'
  | 'json'
  | 'csv'
  | 'tsv'
  | 'yaml'
  | 'xml'
  | 'audio'
  | 'video'
  | 'other';

export interface ConvertInput {
  name: string;
  size: number;
  type: string;
  file?: File;
  /** Real disk path supplied by Tauri drag-drop for large audio/video files (zero RAM copy!) */
  path?: string;
}

export interface ConvertTarget {
  id: string;
  label: string;
  ext: string;
  desc: string;
  needsTauri?: boolean;
  needsFfmpeg?: boolean;
  group?: 'Document' | 'Image' | 'Data' | 'Text' | 'Media' | 'Archive';
}

export interface ConvertOptions {
  quality?: number; // 0.1..1.0 for JPG/WebP
  maxWidth?: number; // 0 = original
  maxPdfPages?: number; // default 15
  onProgress?: (label: string, pct: number) => void;
}

export interface ConvertResult {
  outputName: string;
  savedPath?: string; // present in Tauri
  blob?: Blob; // present in browser or for preview
  previewUrl?: string;
  previewText?: string;
  mime: string;
  sizeBytes: number;
  note?: string;
}

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'svg', 'avif', 'ico', 'jfif']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'wma', 'opus', 'aiff']);
const VIDEO_EXTS = new Set(['mp4', 'mkv', 'mov', 'avi', 'webm', 'flv', 'wmv', 'm4v', 'ts']);

export function getExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

export function getStem(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name || 'converted';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function detectCategory(input: Pick<ConvertInput, 'name' | 'type'>): FileCategory {
  const ext = getExt(input.name);
  if (ext === 'pdf' || input.type === 'application/pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'pptx') return 'pptx';
  if (ext === 'xlsx') return 'xlsx';
  if (ext === 'md' || ext === 'markdown') return 'md';
  if (ext === 'html' || ext === 'htm' || input.type === 'text/html') return 'html';
  if (ext === 'json' || input.type === 'application/json') return 'json';
  if (ext === 'csv') return 'csv';
  if (ext === 'tsv') return 'tsv';
  if (ext === 'yaml' || ext === 'yml') return 'yaml';
  if (ext === 'xml' || input.type.includes('xml')) return 'xml';
  if (IMAGE_EXTS.has(ext) || input.type.startsWith('image/')) return 'image';
  if (AUDIO_EXTS.has(ext) || input.type.startsWith('audio/')) return 'audio';
  if (VIDEO_EXTS.has(ext) || input.type.startsWith('video/')) return 'video';
  if (ext === 'txt' || ext === 'log' || ext === 'ini' || ext === 'env' || input.type.startsWith('text/')) return 'text';
  return 'other';
}

export function getTargetOptions(inputs: ConvertInput[]): ConvertTarget[] {
  if (inputs.length === 0) return [];

  if (inputs.length > 1) {
    const allImages = inputs.every((f) => detectCategory(f) === 'image');
    if (allImages) {
      return [
        { id: 'pdf', label: 'Merged PDF', ext: 'pdf', desc: 'One PDF page per image', group: 'Document' },
        { id: 'zip', label: 'ZIP', ext: 'zip', desc: 'Bundle all files into ZIP', group: 'Archive' },
        { id: 'png', label: 'PNG (ZIP)', ext: 'zip', desc: 'Convert all to PNG in ZIP', group: 'Image' },
        { id: 'jpg', label: 'JPG (ZIP)', ext: 'zip', desc: 'Convert all to JPG in ZIP', group: 'Image' },
        { id: 'webp', label: 'WebP (ZIP)', ext: 'zip', desc: 'Convert all to WebP in ZIP', group: 'Image' },
      ];
    }
    return [
      { id: 'zip', label: 'ZIP', ext: 'zip', desc: 'Bundle dropped files into ZIP', group: 'Archive' },
    ];
  }

  const file = inputs[0];
  const cat = detectCategory(file);
  const srcExt = getExt(file.name);

  switch (cat) {
    case 'pdf':
      return [
        { id: 'png', label: 'PNG', ext: 'png', desc: 'Render PDF pages to PNG (ZIP if >1)', needsTauri: true, group: 'Image' },
        { id: 'jpg', label: 'JPG', ext: 'jpg', desc: 'Render PDF pages to JPG (ZIP if >1)', needsTauri: true, group: 'Image' },
        { id: 'webp', label: 'WebP', ext: 'webp', desc: 'Render PDF pages to WebP (ZIP if >1)', needsTauri: true, group: 'Image' },
        { id: 'txt', label: 'TXT (OCR)', ext: 'txt', desc: 'Extract text offline (Windows OCR)', needsTauri: true, group: 'Text' },
        { id: 'md', label: 'MD (OCR)', ext: 'md', desc: 'Extract Markdown offline (OCR)', needsTauri: true, group: 'Text' },
        { id: 'html', label: 'HTML (OCR)', ext: 'html', desc: 'Styled HTML document from PDF', needsTauri: true, group: 'Document' },
      ];
    case 'image': {
      const list: ConvertTarget[] = [
        { id: 'png', label: 'PNG', ext: 'png', desc: 'Lossless raster PNG', group: 'Image' },
        { id: 'jpg', label: 'JPG', ext: 'jpg', desc: 'Compressed JPEG photo', group: 'Image' },
        { id: 'webp', label: 'WebP', ext: 'webp', desc: 'Modern small WebP image', group: 'Image' },
        { id: 'bmp', label: 'BMP', ext: 'bmp', desc: 'Uncompressed 24-bit bitmap', group: 'Image' },
        { id: 'ico', label: 'ICO', ext: 'ico', desc: 'Windows icon (up to 256px)', group: 'Image' },
        { id: 'pdf', label: 'PDF', ext: 'pdf', desc: 'Wrap image into a PDF page', group: 'Document' },
        { id: 'txt', label: 'TXT (OCR)', ext: 'txt', desc: 'Extract text from image (offline)', needsTauri: true, group: 'Text' },
        { id: 'b64', label: 'Base64', ext: 'txt', desc: 'Data URL string text file', group: 'Text' },
      ];
      return list.filter((t) => !(t.id === srcExt || (srcExt === 'jpeg' && t.id === 'jpg')));
    }
    case 'docx':
      return [
        { id: 'txt', label: 'TXT', ext: 'txt', desc: 'Extract clean plain text', group: 'Text' },
        { id: 'md', label: 'Markdown', ext: 'md', desc: 'Headings & paragraphs as MD', group: 'Text' },
        { id: 'html', label: 'HTML', ext: 'html', desc: 'Styled standalone HTML page', group: 'Document' },
        { id: 'pdf', label: 'PDF', ext: 'pdf', desc: 'Portable text PDF document', group: 'Document' },
      ];
    case 'pptx':
      return [
        { id: 'txt', label: 'TXT', ext: 'txt', desc: 'Slide text per slide', group: 'Text' },
        { id: 'md', label: 'Markdown', ext: 'md', desc: 'Slides as Markdown sections', group: 'Text' },
        { id: 'pdf', label: 'PDF', ext: 'pdf', desc: 'Slide text PDF summary', group: 'Document' },
      ];
    case 'xlsx':
      return [
        { id: 'csv', label: 'CSV', ext: 'csv', desc: 'First sheet as CSV', group: 'Data' },
        { id: 'json', label: 'JSON', ext: 'json', desc: 'Rows as JSON array', group: 'Data' },
        { id: 'tsv', label: 'TSV', ext: 'tsv', desc: 'Tab-separated spreadsheet', group: 'Data' },
        { id: 'md', label: 'MD Table', ext: 'md', desc: 'Markdown formatted table', group: 'Text' },
        { id: 'html', label: 'HTML Table', ext: 'html', desc: 'Styled HTML table', group: 'Document' },
      ];
    case 'md':
      return [
        { id: 'html', label: 'HTML', ext: 'html', desc: 'Styled HTML document', group: 'Document' },
        { id: 'txt', label: 'TXT', ext: 'txt', desc: 'Plain text (stripped MD)', group: 'Text' },
        { id: 'pdf', label: 'PDF', ext: 'pdf', desc: 'Generate printable PDF', group: 'Document' },
      ];
    case 'html':
      return [
        { id: 'txt', label: 'TXT', ext: 'txt', desc: 'Extract readable text', group: 'Text' },
        { id: 'md', label: 'Markdown', ext: 'md', desc: 'Convert headings & links to MD', group: 'Text' },
        { id: 'pdf', label: 'PDF', ext: 'pdf', desc: 'Generate text PDF', group: 'Document' },
      ];
    case 'text':
      return [
        { id: 'pdf', label: 'PDF', ext: 'pdf', desc: 'Convert text into PDF pages', group: 'Document' },
        { id: 'html', label: 'HTML', ext: 'html', desc: 'Wrap in styled HTML page', group: 'Document' },
        { id: 'md', label: 'Markdown', ext: 'md', desc: 'Save as Markdown', group: 'Text' },
        { id: 'json', label: 'JSON', ext: 'json', desc: 'Lines as JSON array', group: 'Data' },
        { id: 'b64', label: 'Base64', ext: 'txt', desc: 'Encode file to Base64', group: 'Text' },
      ];
    case 'json':
      return [
        { id: 'csv', label: 'CSV', ext: 'csv', desc: 'Flatten array of objects', group: 'Data' },
        { id: 'tsv', label: 'TSV', ext: 'tsv', desc: 'Tab-separated rows', group: 'Data' },
        { id: 'yaml', label: 'YAML', ext: 'yaml', desc: 'Convert JSON to YAML', group: 'Data' },
        { id: 'xml', label: 'XML', ext: 'xml', desc: 'Convert JSON to XML', group: 'Data' },
        { id: 'md', label: 'MD Table', ext: 'md', desc: 'Markdown table output', group: 'Text' },
        { id: 'html', label: 'HTML Table', ext: 'html', desc: 'Styled HTML table', group: 'Document' },
        { id: 'txt', label: 'Pretty TXT', ext: 'txt', desc: 'Formatted JSON text', group: 'Text' },
        { id: 'json-min', label: 'Minify', ext: 'min.json', desc: 'Compact single-line JSON', group: 'Data' },
      ];
    case 'csv':
    case 'tsv': {
      const altId = cat === 'csv' ? 'tsv' : 'csv';
      return [
        { id: 'json', label: 'JSON', ext: 'json', desc: 'Rows as JSON objects', group: 'Data' },
        { id: altId, label: altId.toUpperCase(), ext: altId, desc: `Convert to ${altId.toUpperCase()}`, group: 'Data' },
        { id: 'yaml', label: 'YAML', ext: 'yaml', desc: 'Structured YAML list', group: 'Data' },
        { id: 'md', label: 'MD Table', ext: 'md', desc: 'Markdown table', group: 'Text' },
        { id: 'html', label: 'HTML Table', ext: 'html', desc: 'Styled HTML table', group: 'Document' },
        { id: 'xml', label: 'XML', ext: 'xml', desc: 'XML records list', group: 'Data' },
        { id: 'pdf', label: 'PDF', ext: 'pdf', desc: 'Text PDF table summary', group: 'Document' },
      ];
    }
    case 'yaml':
      return [
        { id: 'json', label: 'JSON', ext: 'json', desc: 'Parse YAML to JSON', group: 'Data' },
        { id: 'txt', label: 'TXT', ext: 'txt', desc: 'Plain text copy', group: 'Text' },
      ];
    case 'xml':
      return [
        { id: 'json', label: 'JSON', ext: 'json', desc: 'XML tree as JSON', group: 'Data' },
        { id: 'txt', label: 'TXT', ext: 'txt', desc: 'Extract element text', group: 'Text' },
        { id: 'html', label: 'HTML', ext: 'html', desc: 'Pretty-printed HTML view', group: 'Document' },
      ];
    case 'audio':
      return (['mp3', 'wav', 'flac', 'm4a', 'ogg', 'opus'] as const)
        .filter((e) => e !== srcExt)
        .map((e) => ({
          id: e,
          label: e.toUpperCase(),
          ext: e,
          desc: `Convert audio to ${e.toUpperCase()}`,
          needsTauri: true,
          needsFfmpeg: true,
          group: 'Media' as const,
        }));
    case 'video': {
      const videoTargets: ConvertTarget[] = [
        { id: 'mp4', label: 'MP4', ext: 'mp4', desc: 'Universal H.264 video', needsTauri: true, needsFfmpeg: true, group: 'Media' },
        { id: 'webm', label: 'WebM', ext: 'webm', desc: 'Compact VP9 web video', needsTauri: true, needsFfmpeg: true, group: 'Media' },
        { id: 'mkv', label: 'MKV', ext: 'mkv', desc: 'Matroska container', needsTauri: true, needsFfmpeg: true, group: 'Media' },
        { id: 'mov', label: 'MOV', ext: 'mov', desc: 'QuickTime H.264', needsTauri: true, needsFfmpeg: true, group: 'Media' },
        { id: 'gif', label: 'GIF', ext: 'gif', desc: 'Animated GIF (12fps, 640px)', needsTauri: true, needsFfmpeg: true, group: 'Media' },
        { id: 'mp3', label: 'MP3 Audio', ext: 'mp3', desc: 'Extract audio track as MP3', needsTauri: true, needsFfmpeg: true, group: 'Media' },
        { id: 'wav', label: 'WAV Audio', ext: 'wav', desc: 'Extract lossless WAV audio', needsTauri: true, needsFfmpeg: true, group: 'Media' },
        { id: 'm4a', label: 'M4A Audio', ext: 'm4a', desc: 'Extract AAC M4A audio', needsTauri: true, needsFfmpeg: true, group: 'Media' },
      ];
      return videoTargets.filter((t) => !(t.ext === srcExt && !t.label.includes('Audio')));
    }
    default:
      return [
        { id: 'zip', label: 'ZIP', ext: 'zip', desc: 'Wrap file in ZIP archive', group: 'Archive' },
        { id: 'b64', label: 'Base64', ext: 'txt', desc: 'Base64 text encoding', group: 'Text' },
      ];
  }
}

/* ==================== BINARY HELPERS ==================== */

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(raw: string): Uint8Array {
  const b64 = raw.includes(';base64,') ? raw.split(';base64,')[1] : raw;
  const bin = atob(b64.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error('Failed reading file'));
    r.readAsDataURL(blob);
  });
}

async function readInputBytes(input: ConvertInput): Promise<Uint8Array> {
  if (input.file) return new Uint8Array(await input.file.arrayBuffer());
  throw new Error('File contents unavailable. Please re-drop or browse the file.');
}

async function readInputText(input: ConvertInput): Promise<string> {
  if (input.file) return await input.file.text();
  throw new Error('File contents unavailable.');
}

/* -------------------- CRC32 & ZIP WRITER (STORE) -------------------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x21, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x21, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);

    parts.push(local, data);
    central.push(cd);
    offset += local.length + data.length;
  }

  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const totalLen = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let p = 0;
  for (const chunk of [...parts, ...central, eocd]) {
    out.set(chunk, p);
    p += chunk.length;
  }
  return out;
}

/* -------------------- ZIP READER (FOR DOCX/PPTX/XLSX) -------------------- */

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(data);
  void writer.write(copy).then(() => writer.close());
  const buf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(buf);
}

async function readZipTextEntries(zipBytes: Uint8Array, matcher: (name: string) => boolean): Promise<Map<string, string>> {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  let eocdPos = -1;
  for (let i = zipBytes.length - 22; i >= Math.max(0, zipBytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) throw new Error('Invalid Office/ZIP archive.');
  const totalEntries = view.getUint16(eocdPos + 10, true);
  const cdOffset = view.getUint32(eocdPos + 16, true);
  const dec = new TextDecoder();
  const result = new Map<string, string>();
  let pos = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = dec.decode(zipBytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    if (!matcher(name)) continue;
    const lNameLen = view.getUint16(localOffset + 26, true);
    const lExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const rawSlice = zipBytes.subarray(dataStart, dataStart + compSize);
    const uncompressed = method === 0 ? rawSlice : method === 8 ? await inflateRaw(rawSlice) : null;
    if (uncompressed) result.set(name, dec.decode(uncompressed));
  }
  return result;
}

/* -------------------- CANVAS / BMP / ICO / PDF ENCODERS -------------------- */

async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed decoding image.'));
    img.src = src;
  });
}

function renderToCanvas(img: HTMLImageElement, maxWidth = 0, fillWhite = false): HTMLCanvasElement {
  const nw = img.naturalWidth || img.width || 1;
  const nh = img.naturalHeight || img.height || 1;
  const scale = maxWidth > 0 && nw > maxWidth ? maxWidth / nw : 1;
  const w = Math.max(1, Math.round(nw * scale));
  const h = Math.max(1, Math.round(nh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  if (fillWhite) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

async function canvasToBytes(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error(`Browser could not encode ${mime}`))),
      mime,
      quality,
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

function encodeBmp24(canvas: HTMLCanvasElement): Uint8Array {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const { width: w, height: h } = canvas;
  const imgData = ctx.getImageData(0, 0, w, h).data;
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const pixelBytes = rowSize * h;
  const out = new Uint8Array(54 + pixelBytes);
  const dv = new DataView(out.buffer);
  out[0] = 0x42; // B
  out[1] = 0x4d; // M
  dv.setUint32(2, 54 + pixelBytes, true);
  dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true);
  dv.setInt32(18, w, true);
  dv.setInt32(22, h, true);
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 24, true);
  dv.setUint32(34, pixelBytes, true);
  for (let y = 0; y < h; y++) {
    const srcY = h - 1 - y;
    for (let x = 0; x < w; x++) {
      const si = (srcY * w + x) * 4;
      const di = 54 + y * rowSize + x * 3;
      const a = imgData[si + 3] / 255;
      out[di] = Math.round(imgData[si + 2] * a + 255 * (1 - a));
      out[di + 1] = Math.round(imgData[si + 1] * a + 255 * (1 - a));
      out[di + 2] = Math.round(imgData[si] * a + 255 * (1 - a));
    }
  }
  return out;
}

async function encodeIcoFromImage(img: HTMLImageElement): Promise<Uint8Array> {
  const sizes = [256];
  const pngs: Array<{ size: number; bytes: Uint8Array }> = [];
  for (const s of sizes) {
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    const ratio = Math.min(s / (img.naturalWidth || 1), s / (img.naturalHeight || 1));
    const dw = Math.round((img.naturalWidth || 1) * ratio);
    const dh = Math.round((img.naturalHeight || 1) * ratio);
    ctx.drawImage(img, Math.round((s - dw) / 2), Math.round((s - dh) / 2), dw, dh);
    pngs.push({ size: s, bytes: await canvasToBytes(c, 'image/png') });
  }
  const headerLen = 6 + pngs.length * 16;
  const totalLen = headerLen + pngs.reduce((a, p) => a + p.bytes.length, 0);
  const out = new Uint8Array(totalLen);
  const dv = new DataView(out.buffer);
  dv.setUint16(0, 0, true);
  dv.setUint16(2, 1, true); // ICO
  dv.setUint16(4, pngs.length, true);
  let offset = headerLen;
  pngs.forEach((p, idx) => {
    const off = 6 + idx * 16;
    out[off] = p.size >= 256 ? 0 : p.size;
    out[off + 1] = p.size >= 256 ? 0 : p.size;
    dv.setUint16(off + 4, 1, true);
    dv.setUint16(off + 6, 32, true);
    dv.setUint32(off + 8, p.bytes.length, true);
    dv.setUint32(off + 12, offset, true);
    out.set(p.bytes, offset);
    offset += p.bytes.length;
  });
  return out;
}

/** Pure-TS multi-page PDF 1.4 writer embedding JPEG XObjects (zero dependencies!). */
function buildImagePdf(pages: Array<{ jpeg: Uint8Array; width: number; height: number }>): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let cursor = 0;

  const push = (data: Uint8Array | string) => {
    const b = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(b);
    cursor += b.length;
  };
  const startObj = (num: number) => {
    offsets[num] = cursor;
    push(`${num} 0 obj\n`);
  };

  push('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  const pageObjNums: number[] = [];
  let nextObj = 3;

  const items = pages.map((p) => {
    const imgObj = nextObj++;
    const contentObj = nextObj++;
    const pageObj = nextObj++;
    pageObjNums.push(pageObj);
    return { ...p, imgObj, contentObj, pageObj };
  });

  startObj(1);
  push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  startObj(2);
  push(`<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`);

  for (const it of items) {
    // Fit page inside reasonable pt bounds preserving exact aspect ratio (max 612pt wide or 792pt tall)
    const scale = Math.min(595 / it.width, 842 / it.height);
    const pw = Math.round(it.width * scale * 100) / 100;
    const ph = Math.round(it.height * scale * 100) / 100;

    startObj(it.imgObj);
    push(
      `<< /Type /XObject /Subtype /Image /Width ${it.width} /Height ${it.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${it.jpeg.length} >>\nstream\n`,
    );
    push(it.jpeg);
    push('\nendstream\nendobj\n');

    const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    startObj(it.contentObj);
    push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);

    startObj(it.pageObj);
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${it.imgObj} 0 R >> >> /Contents ${it.contentObj} 0 R >>\nendobj\n`,
    );
  }

  const xrefStart = cursor;
  push(`xref\n0 ${nextObj}\n0000000000 65535 f \n`);
  for (let i = 1; i < nextObj; i++) {
    push(`${String(offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${nextObj} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

  const out = new Uint8Array(cursor);
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

/** Pure-TS multi-page PDF 1.4 text generator using Type1 Helvetica with word wrapping. */
function buildTextPdf(text: string, title = 'Document'): Uint8Array {
  const safeAscii = (s: string) =>
    s
      .replace(/\r\n/g, '\n')
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/[–—]/g, '-')
      .replace(/•/g, '*')
      .replace(/[^\x09\x0A\x20-\x7E]/g, '?');

  const escapePdf = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const maxChars = 88;
  const wrapped: string[] = [];
  for (const rawLine of safeAscii(text).split('\n')) {
    if (!rawLine.trim()) {
      wrapped.push('');
      continue;
    }
    const words = rawLine.split(/\s+/);
    let cur = '';
    for (const w of words) {
      if (!cur) cur = w;
      else if (cur.length + 1 + w.length <= maxChars) cur += ` ${w}`;
      else {
        wrapped.push(cur);
        cur = w;
      }
      while (cur.length > maxChars) {
        wrapped.push(cur.slice(0, maxChars));
        cur = cur.slice(maxChars);
      }
    }
    if (cur) wrapped.push(cur);
  }
  if (wrapped.length === 0) wrapped.push('');

  const linesPerPage = 52;
  const pageLines: string[][] = [];
  for (let i = 0; i < wrapped.length; i += linesPerPage) {
    pageLines.push(wrapped.slice(i, i + linesPerPage));
  }

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let cursor = 0;
  const push = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    cursor += b.length;
  };
  const startObj = (n: number) => {
    offsets[n] = cursor;
    push(`${n} 0 obj\n`);
  };

  push('%PDF-1.4\n');
  startObj(1);
  push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  const fontObj = 3;
  const pageNums: number[] = [];
  let nextObj = 4;
  const pagesData = pageLines.map((lines) => {
    const cObj = nextObj++;
    const pObj = nextObj++;
    pageNums.push(pObj);
    return { lines, cObj, pObj };
  });

  startObj(2);
  push(`<< /Type /Pages /Kids [${pageNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageNums.length} >>\nendobj\n`);

  startObj(fontObj);
  push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');

  for (const pd of pagesData) {
    const stream = [
      'BT',
      '/F1 10 Tf',
      '14 TL',
      '48 790 Td',
      ...pd.lines.map((l) => `(${escapePdf(l)}) Tj T*`),
      'ET',
    ].join('\n');
    startObj(pd.cObj);
    push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);

    startObj(pd.pObj);
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${pd.cObj} 0 R >>\nendobj\n`,
    );
  }

  const xrefStart = cursor;
  push(`xref\n0 ${nextObj}\n0000000000 65535 f \n`);
  for (let i = 1; i < nextObj; i++) {
    push(`${String(offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${nextObj} /Root 1 0 R /Info << /Title (${escapePdf(safeAscii(title))}) >> >>\nstartxref\n${xrefStart}\n%%EOF`);

  const out = new Uint8Array(cursor);
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

/* -------------------- TEXT / DATA / OFFICE CONVERTERS -------------------- */

function parseCsvRows(input: string, delim = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function rowsToDelim(rows: string[][], delim: string): string {
  const esc = (v: string) => {
    const s = String(v ?? '');
    return s.includes(delim) || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(esc).join(delim)).join('\n');
}

function rowsToObjects(rows: string[][]): Record<string, string>[] {
  if (rows.length === 0) return [];
  const headers = rows[0].map((h, i) => h.trim() || `col_${i + 1}`);
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = r[i] ?? '';
    });
    return obj;
  });
}

function objectsToRows(data: unknown): string[][] {
  if (!Array.isArray(data)) {
    if (data && typeof data === 'object') return objectsToRows([data]);
    return [['value'], [String(data)]];
  }
  const objs: Record<string, unknown>[] = data.map((item) =>
    item && typeof item === 'object' ? (item as Record<string, unknown>) : { value: item },
  );
  const keys = Array.from(new Set(objs.flatMap((o) => Object.keys(o))));
  return [
    keys,
    ...objs.map((o) =>
      keys.map((k) => {
        const v = o[k];
        if (v == null) return '';
        return typeof v === 'object' ? JSON.stringify(v) : String(v);
      }),
    ),
  ];
}

function toYaml(val: unknown, indent = 0): string {
  const pad = '  '.repeat(indent);
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'string') {
    if (/[\n:#{}[\],&*!|>'"%@`]/.test(val) || val.trim() !== val || val === '') {
      return JSON.stringify(val);
    }
    return val;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]';
    return val
      .map((item) => {
        if (item && typeof item === 'object') {
          const inner = toYaml(item, indent + 1);
          return `${pad}- ${inner.trimStart()}`;
        }
        return `${pad}- ${toYaml(item, indent + 1)}`;
      })
      .join('\n');
  }
  const entries = Object.entries(val as Record<string, unknown>);
  if (entries.length === 0) return '{}';
  return entries
    .map(([k, v]) => {
      if (v && typeof v === 'object') return `${pad}${k}:\n${toYaml(v, indent + 1)}`;
      return `${pad}${k}: ${toYaml(v, indent + 1)}`;
    })
    .join('\n');
}

function parseSimpleYaml(text: string): unknown {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  const root: Record<string, unknown> = {};
  const list: unknown[] = [];
  let isList = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('- ')) {
      isList = true;
      const body = trimmed.slice(2).trim();
      const idx = body.indexOf(':');
      if (idx > 0 && !body.startsWith('"')) {
        list.push({ [body.slice(0, idx).trim()]: parseScalar(body.slice(idx + 1).trim()) });
      } else {
        list.push(parseScalar(body));
      }
    } else {
      const idx = trimmed.indexOf(':');
      if (idx > 0) root[trimmed.slice(0, idx).trim()] = parseScalar(trimmed.slice(idx + 1).trim());
    }
  }
  return isList ? list : root;
}

function parseScalar(raw: string): unknown {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (raw === 'null' || raw === '~') return null;
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) return raw.slice(1, -1);
  return raw;
}

function escHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function wrapHtmlDoc(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escHtml(title)}</title>
<style>
  body { font-family: 'Segoe UI', system-ui, sans-serif; max-width: 860px; margin: 40px auto; padding: 0 24px; color: #18181b; line-height: 1.65; }
  pre { background: #f4f4f5; padding: 14px; border-radius: 10px; overflow-x: auto; }
  code { font-family: ui-monospace, monospace; background: #f4f4f5; padding: 2px 5px; border-radius: 4px; }
  table { border-collapse: collapse; width: 100%; margin: 16px 0; }
  th, td { border: 1px solid #e4e4e7; padding: 8px 10px; text-align: left; }
  th { background: #f4f4f5; }
  h1, h2, h3 { line-height: 1.25; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

function rowsToMdTable(rows: string[][]): string {
  if (rows.length === 0) return '';
  const head = `| ${rows[0].map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`;
  const sep = `| ${rows[0].map(() => '---').join(' | ')} |`;
  const body = rows.slice(1).map((r) => `| ${r.map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`);
  return [head, sep, ...body].join('\n');
}

function rowsToHtmlTable(rows: string[][], title: string): string {
  if (rows.length === 0) return wrapHtmlDoc(title, '<p>Empty table</p>');
  const thead = `<thead><tr>${rows[0].map((c) => `<th>${escHtml(c)}</th>`).join('')}</tr></thead>`;
  const tbody = `<tbody>${rows
    .slice(1)
    .map((r) => `<tr>${r.map((c) => `<td>${escHtml(c)}</td>`).join('')}</tr>`)
    .join('\n')}</tbody>`;
  return wrapHtmlDoc(title, `<table>${thead}\n${tbody}</table>`);
}

function jsonToXml(val: unknown, tag = 'item'): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (val === null || val === undefined) return `<${tag} />`;
  if (typeof val !== 'object') return `<${tag}>${esc(String(val))}</${tag}>`;
  if (Array.isArray(val)) return val.map((v) => jsonToXml(v, tag)).join('\n');
  return `<${tag}>\n${Object.entries(val as Record<string, unknown>)
    .map(([k, v]) => `  ${jsonToXml(v, k.replace(/[^a-zA-Z0-9_-]/g, '_'))}`)
    .join('\n')}\n</${tag}>`;
}

function xmlNodeToJson(node: Element): unknown {
  const children = Array.from(node.children);
  if (children.length === 0) return node.textContent ?? '';
  const obj: Record<string, unknown> = {};
  for (const child of children) {
    const val = xmlNodeToJson(child);
    if (child.tagName in obj) {
      const cur = obj[child.tagName];
      obj[child.tagName] = Array.isArray(cur) ? [...cur, val] : [cur, val];
    } else {
      obj[child.tagName] = val;
    }
  }
  return obj;
}

function mdToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inList = false;
  let inCode = false;
  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };
  const inline = (s: string) =>
    escHtml(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      closeList();
      out.push(inCode ? '</code></pre>' : '<pre><code>');
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      out.push(escHtml(line));
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      closeList();
      out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
    } else if (/^[-*]\s+/.test(line.trim())) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inline(line.trim().slice(2))}</li>`);
    } else if (!line.trim()) {
      closeList();
    } else {
      closeList();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  if (inCode) out.push('</code></pre>');
  return out.join('\n');
}

function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? '';
    if (n.nodeType !== Node.ELEMENT_NODE) return '';
    const el = n as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner = Array.from(el.childNodes).map(walk).join('');
    if (tag === 'h1') return `\n# ${inner.trim()}\n\n`;
    if (tag === 'h2') return `\n## ${inner.trim()}\n\n`;
    if (tag === 'h3') return `\n### ${inner.trim()}\n\n`;
    if (tag === 'p' || tag === 'div') return `${inner.trim()}\n\n`;
    if (tag === 'br') return '\n';
    if (tag === 'li') return `- ${inner.trim()}\n`;
    if (tag === 'strong' || tag === 'b') return `**${inner}**`;
    if (tag === 'em' || tag === 'i') return `*${inner}*`;
    if (tag === 'code') return `\`${inner}\``;
    if (tag === 'a') return `[${inner}](${el.getAttribute('href') ?? ''})`;
    if (tag === 'script' || tag === 'style') return '';
    return inner;
  };
  return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim();
}

async function extractDocx(bytes: Uint8Array): Promise<{ text: string; md: string; html: string }> {
  const entries = await readZipTextEntries(bytes, (n) => n === 'word/document.xml');
  const xml = entries.get('word/document.xml');
  if (!xml) throw new Error('No word/document.xml found in DOCX.');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const paras = Array.from(doc.getElementsByTagName('w:p'));
  const lines: string[] = [];
  const mdLines: string[] = [];
  const htmlParts: string[] = [];

  for (const p of paras) {
    const pStyle = p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') ?? '';
    const runs = Array.from(p.getElementsByTagName('w:t')).map((t) => t.textContent ?? '').join('');
    if (!runs.trim()) {
      lines.push('');
      continue;
    }
    lines.push(runs);
    if (/Heading1/i.test(pStyle)) {
      mdLines.push(`# ${runs}`);
      htmlParts.push(`<h1>${escHtml(runs)}</h1>`);
    } else if (/Heading2/i.test(pStyle)) {
      mdLines.push(`## ${runs}`);
      htmlParts.push(`<h2>${escHtml(runs)}</h2>`);
    } else if (/Heading3/i.test(pStyle)) {
      mdLines.push(`### ${runs}`);
      htmlParts.push(`<h3>${escHtml(runs)}</h3>`);
    } else {
      mdLines.push(runs);
      htmlParts.push(`<p>${escHtml(runs)}</p>`);
    }
  }
  return {
    text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    md: mdLines.join('\n\n').trim(),
    html: htmlParts.join('\n'),
  };
}

async function extractPptx(bytes: Uint8Array): Promise<{ text: string; md: string }> {
  const entries = await readZipTextEntries(bytes, (n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n));
  const sorted = Array.from(entries.entries()).sort((a, b) => {
    const na = Number(a[0].match(/slide(\d+)\.xml/i)?.[1] ?? 0);
    const nb = Number(b[0].match(/slide(\d+)\.xml/i)?.[1] ?? 0);
    return na - nb;
  });
  if (sorted.length === 0) throw new Error('No slides found in PPTX.');
  const txt: string[] = [];
  const md: string[] = [];
  sorted.forEach(([, xml], idx) => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const paras = Array.from(doc.getElementsByTagName('a:p'))
      .map((p) => Array.from(p.getElementsByTagName('a:t')).map((t) => t.textContent ?? '').join(''))
      .filter((s) => s.trim());
    txt.push(`--- Slide ${idx + 1} ---\n${paras.join('\n')}`);
    md.push(`## Slide ${idx + 1}\n\n${paras.map((l, i) => (i === 0 ? `**${l}**` : `- ${l}`)).join('\n')}`);
  });
  return { text: txt.join('\n\n'), md: md.join('\n\n') };
}

async function extractXlsxRows(bytes: Uint8Array): Promise<string[][]> {
  const entries = await readZipTextEntries(
    bytes,
    (n) => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/i.test(n),
  );
  const shared: string[] = [];
  const ssXml = entries.get('xl/sharedStrings.xml');
  if (ssXml) {
    const doc = new DOMParser().parseFromString(ssXml, 'application/xml');
    for (const si of Array.from(doc.getElementsByTagName('si'))) {
      shared.push(Array.from(si.getElementsByTagName('t')).map((t) => t.textContent ?? '').join(''));
    }
  }
  const sheetEntry = Array.from(entries.entries())
    .filter(([k]) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort()[0];
  if (!sheetEntry) throw new Error('No worksheet found in XLSX.');
  const doc = new DOMParser().parseFromString(sheetEntry[1], 'application/xml');
  const colToIdx = (ref: string) => {
    const letters = ref.replace(/\d+/g, '');
    let idx = 0;
    for (const ch of letters) idx = idx * 26 + (ch.charCodeAt(0) - 64);
    return Math.max(0, idx - 1);
  };
  const rows: string[][] = [];
  for (const rowEl of Array.from(doc.getElementsByTagName('row'))) {
    const row: string[] = [];
    for (const c of Array.from(rowEl.getElementsByTagName('c'))) {
      const ref = c.getAttribute('r') ?? '';
      const ci = ref ? colToIdx(ref) : row.length;
      const t = c.getAttribute('t');
      let val = '';
      if (t === 's') {
        const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
        val = shared[Number(v)] ?? '';
      } else if (t === 'inlineStr') {
        val = Array.from(c.getElementsByTagName('t')).map((x) => x.textContent ?? '').join('');
      } else {
        val = c.getElementsByTagName('v')[0]?.textContent ?? '';
      }
      while (row.length <= ci) row.push('');
      row[ci] = val;
    }
    rows.push(row);
  }
  return rows;
}

/* ==================== SAVE / DOWNLOAD HELPER ==================== */

async function finalizeBytes(
  outputName: string,
  bytes: Uint8Array,
  mime: string,
  extra?: Partial<ConvertResult>,
): Promise<ConvertResult> {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], { type: mime });
  const previewUrl = mime.startsWith('image/') ? URL.createObjectURL(blob) : undefined;

  if (isTauriRuntime()) {
    const savedPath = await kalaBridge.saveConvertedFile(outputName, bytesToBase64(bytes));
    return { outputName, savedPath, blob, previewUrl, mime, sizeBytes: bytes.length, ...extra };
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = outputName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { outputName, blob, previewUrl, mime, sizeBytes: bytes.length, ...extra };
}

async function finalizeText(
  outputName: string,
  text: string,
  mime: string,
  extra?: Partial<ConvertResult>,
): Promise<ConvertResult> {
  const bytes = new TextEncoder().encode(text);
  return finalizeBytes(outputName, bytes, mime, { previewText: text.slice(0, 2000), ...extra });
}

/* ==================== MAIN DISPATCH ==================== */

export async function pathsToConvertInputs(paths: string[]): Promise<ConvertInput[]> {
  const results: ConvertInput[] = [];
  for (const p of paths) {
    const ext = getExt(p);
    const name = p.split(/[/\\]/).pop() ?? p;
    if (AUDIO_EXTS.has(ext) || VIDEO_EXTS.has(ext)) {
      results.push({ name, size: 0, type: '', path: p });
    } else {
      const payload = await kalaBridge.readFileBase64(p);
      const bytes = base64ToBytes(payload.base64);
      const copy = new Uint8Array(bytes);
      const file = new File([copy], payload.name, { type: payload.mime });
      results.push({ name: payload.name, size: payload.size, type: payload.mime, file, path: p });
    }
  }
  return results;
}

export async function convertFiles(
  inputs: ConvertInput[],
  targetId: string,
  options: ConvertOptions = {},
): Promise<ConvertResult> {
  if (inputs.length === 0) throw new Error('Drop or choose a file first.');
  const quality = options.quality ?? 0.9;
  const maxWidth = options.maxWidth ?? 0;
  const maxPdfPages = options.maxPdfPages ?? 15;
  const onProgress = options.onProgress ?? (() => {});

  // --- MULTI-FILE BATCHES ---
  if (inputs.length > 1) {
    if (targetId === 'pdf') {
      const pdfPages: Array<{ jpeg: Uint8Array; width: number; height: number }> = [];
      for (let i = 0; i < inputs.length; i++) {
        onProgress(`Processing image ${i + 1}/${inputs.length}…`, Math.round(((i + 1) / inputs.length) * 90));
        const bytes = await readInputBytes(inputs[i]);
        const url = await blobToDataUrl(new Blob([new Uint8Array(bytes)], { type: inputs[i].type || 'image/*' }));
        const img = await loadImageElement(url);
        const canvas = renderToCanvas(img, maxWidth || 2000, true);
        const jpeg = await canvasToBytes(canvas, 'image/jpeg', quality);
        pdfPages.push({ jpeg, width: canvas.width, height: canvas.height });
      }
      const pdf = buildImagePdf(pdfPages);
      return finalizeBytes(`${getStem(inputs[0].name)}_merged.pdf`, pdf, 'application/pdf', {
        note: `${pdfPages.length} pages merged`,
      });
    }
    if (targetId === 'zip') {
      const entries: Array<{ name: string; data: Uint8Array }> = [];
      for (let i = 0; i < inputs.length; i++) {
        onProgress(`Packing ${i + 1}/${inputs.length}…`, Math.round(((i + 1) / inputs.length) * 90));
        entries.push({ name: inputs[i].name, data: await readInputBytes(inputs[i]) });
      }
      return finalizeBytes(`${getStem(inputs[0].name)}_bundle.zip`, buildZip(entries), 'application/zip', {
        note: `${entries.length} files packed`,
      });
    }
    if (targetId === 'png' || targetId === 'jpg' || targetId === 'webp') {
      const mime = targetId === 'jpg' ? 'image/jpeg' : `image/${targetId}`;
      const entries: Array<{ name: string; data: Uint8Array }> = [];
      for (let i = 0; i < inputs.length; i++) {
        onProgress(`Converting ${i + 1}/${inputs.length}…`, Math.round(((i + 1) / inputs.length) * 90));
        const bytes = await readInputBytes(inputs[i]);
        const url = await blobToDataUrl(new Blob([new Uint8Array(bytes)], { type: inputs[i].type || 'image/*' }));
        const img = await loadImageElement(url);
        const canvas = renderToCanvas(img, maxWidth, targetId === 'jpg');
        const out = await canvasToBytes(canvas, mime, targetId === 'png' ? undefined : quality);
        entries.push({ name: `${getStem(inputs[i].name)}.${targetId}`, data: out });
      }
      return finalizeBytes(`${getStem(inputs[0].name)}_${targetId}.zip`, buildZip(entries), 'application/zip', {
        note: `${entries.length} images converted`,
      });
    }
  }

  const input = inputs[0];
  const stem = getStem(input.name);
  const srcExt = getExt(input.name);
  const cat = detectCategory(input);

  // --- GENERIC ZIP / BASE64 ---
  if (targetId === 'zip') {
    const data = await readInputBytes(input);
    return finalizeBytes(`${stem}.zip`, buildZip([{ name: input.name, data }]), 'application/zip');
  }
  if (targetId === 'b64') {
    const data = await readInputBytes(input);
    const mime = input.type || 'application/octet-stream';
    return finalizeText(`${stem}_base64.txt`, `data:${mime};base64,${bytesToBase64(data)}`, 'text/plain');
  }

  // --- AUDIO / VIDEO (via native ffmpeg) ---
  if (cat === 'audio' || cat === 'video') {
    if (!isTauriRuntime()) {
      throw new Error('Audio/Video conversion requires the Kala desktop app (ffmpeg).');
    }
    onProgress(`Converting via ffmpeg → .${targetId}…`, 50);
    let savedPath: string;
    if (input.path) {
      savedPath = await kalaBridge.convertMediaPath(input.path, targetId, stem);
    } else {
      const data = await readInputBytes(input);
      savedPath = await kalaBridge.convertMediaBase64(bytesToBase64(data), srcExt, targetId, stem);
    }
    return {
      outputName: savedPath.split(/[/\\]/).pop() ?? `${stem}.${targetId}`,
      savedPath,
      mime: `${cat === 'video' && !['mp3', 'wav', 'm4a', 'flac', 'ogg', 'opus'].includes(targetId) ? 'video' : 'audio'}/${targetId}`,
      sizeBytes: 0,
      note: 'Converted locally with ffmpeg',
    };
  }

  // --- PDF (Windows.Data.Pdf + Windows.Media.Ocr) ---
  if (cat === 'pdf') {
    if (!isTauriRuntime()) {
      throw new Error('PDF conversion uses Windows native PDF engine inside the Kala desktop app.');
    }
    onProgress('Reading PDF…', 15);
    const pdfBytes = await readInputBytes(input);
    const pdfB64 = bytesToBase64(pdfBytes);

    if (targetId === 'txt' || targetId === 'md' || targetId === 'html') {
      onProgress('Extracting text offline (Windows OCR)…', 45);
      const text = await kalaBridge.pdfToOcrText(pdfB64, maxPdfPages);
      if (targetId === 'txt') return finalizeText(`${stem}.txt`, text || '(No text detected)', 'text/plain');
      if (targetId === 'md') {
        const md = text.replace(/^--- Page (\d+) ---$/gm, '## Page $1');
        return finalizeText(`${stem}.md`, md, 'text/markdown');
      }
      const html = wrapHtmlDoc(stem, mdToHtml(text.replace(/^--- Page (\d+) ---$/gm, '## Page $1')));
      return finalizeText(`${stem}.html`, html, 'text/html');
    }

    const totalPages = await kalaBridge.pdfPageCount(pdfB64);
    const count = Math.min(totalPages, maxPdfPages);
    const entries: Array<{ name: string; data: Uint8Array }> = [];
    let firstPreview: string | undefined;

    for (let i = 0; i < count; i++) {
      onProgress(`Rendering page ${i + 1}/${count}…`, Math.round(((i + 1) / count) * 90));
      const pngDataUrl = await kalaBridge.pdfRenderPagePngBase64(pdfB64, i, maxWidth || 1600);
      if (targetId === 'png') {
        const data = base64ToBytes(pngDataUrl);
        if (i === 0) firstPreview = pngDataUrl;
        entries.push({ name: `${stem}_p${String(i + 1).padStart(2, '0')}.png`, data });
      } else {
        const img = await loadImageElement(pngDataUrl);
        const canvas = renderToCanvas(img, maxWidth, targetId === 'jpg');
        const mime = targetId === 'jpg' ? 'image/jpeg' : 'image/webp';
        const data = await canvasToBytes(canvas, mime, quality);
        if (i === 0) firstPreview = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: mime }));
        entries.push({ name: `${stem}_p${String(i + 1).padStart(2, '0')}.${targetId}`, data });
      }
    }

    const note =
      totalPages > count
        ? `Rendered first ${count} of ${totalPages} pages`
        : `${count} ${count === 1 ? 'page' : 'pages'} rendered`;

    if (entries.length === 1) {
      const mime = targetId === 'jpg' ? 'image/jpeg' : `image/${targetId}`;
      return finalizeBytes(`${stem}.${targetId}`, entries[0].data, mime, { previewUrl: firstPreview, note });
    }
    return finalizeBytes(`${stem}_${targetId}_pages.zip`, buildZip(entries), 'application/zip', {
      previewUrl: firstPreview,
      note,
    });
  }

  // --- IMAGE ---
  if (cat === 'image') {
    onProgress('Decoding image…', 30);
    const data = await readInputBytes(input);
    const dataUrl = await blobToDataUrl(new Blob([new Uint8Array(data)], { type: input.type || 'image/*' }));

    if (targetId === 'txt') {
      if (!isTauriRuntime()) throw new Error('Offline OCR requires the Kala desktop app.');
      onProgress('Running Windows OCR…', 60);
      const text = await kalaBridge.ocrImageDataUrl(dataUrl);
      return finalizeText(`${stem}.txt`, text || '(No text detected)', 'text/plain');
    }

    const img = await loadImageElement(dataUrl);
    if (targetId === 'bmp') {
      const canvas = renderToCanvas(img, maxWidth, true);
      return finalizeBytes(`${stem}.bmp`, encodeBmp24(canvas), 'image/bmp');
    }
    if (targetId === 'ico') {
      return finalizeBytes(`${stem}.ico`, await encodeIcoFromImage(img), 'image/x-icon');
    }
    if (targetId === 'pdf') {
      const canvas = renderToCanvas(img, maxWidth || 2000, true);
      const jpeg = await canvasToBytes(canvas, 'image/jpeg', quality);
      return finalizeBytes(`${stem}.pdf`, buildImagePdf([{ jpeg, width: canvas.width, height: canvas.height }]), 'application/pdf');
    }
    const mime = targetId === 'jpg' ? 'image/jpeg' : `image/${targetId}`;
    const canvas = renderToCanvas(img, maxWidth, targetId === 'jpg');
    const out = await canvasToBytes(canvas, mime, targetId === 'png' ? undefined : quality);
    return finalizeBytes(`${stem}.${targetId}`, out, mime);
  }

  // --- OFFICE (DOCX / PPTX / XLSX) ---
  if (cat === 'docx') {
    onProgress('Reading DOCX…', 40);
    const parsed = await extractDocx(await readInputBytes(input));
    if (targetId === 'txt') return finalizeText(`${stem}.txt`, parsed.text, 'text/plain');
    if (targetId === 'md') return finalizeText(`${stem}.md`, parsed.md, 'text/markdown');
    if (targetId === 'html') return finalizeText(`${stem}.html`, wrapHtmlDoc(stem, parsed.html), 'text/html');
    if (targetId === 'pdf') return finalizeBytes(`${stem}.pdf`, buildTextPdf(parsed.text, stem), 'application/pdf', { previewText: parsed.text.slice(0, 1200) });
  }
  if (cat === 'pptx') {
    onProgress('Reading PPTX…', 40);
    const parsed = await extractPptx(await readInputBytes(input));
    if (targetId === 'txt') return finalizeText(`${stem}.txt`, parsed.text, 'text/plain');
    if (targetId === 'md') return finalizeText(`${stem}.md`, parsed.md, 'text/markdown');
    if (targetId === 'pdf') return finalizeBytes(`${stem}.pdf`, buildTextPdf(parsed.text, stem), 'application/pdf', { previewText: parsed.text.slice(0, 1200) });
  }
  if (cat === 'xlsx') {
    onProgress('Reading XLSX…', 40);
    const rows = await extractXlsxRows(await readInputBytes(input));
    if (targetId === 'csv') return finalizeText(`${stem}.csv`, rowsToDelim(rows, ','), 'text/csv');
    if (targetId === 'tsv') return finalizeText(`${stem}.tsv`, rowsToDelim(rows, '\t'), 'text/tab-separated-values');
    if (targetId === 'json') return finalizeText(`${stem}.json`, JSON.stringify(rowsToObjects(rows), null, 2), 'application/json');
    if (targetId === 'md') return finalizeText(`${stem}.md`, rowsToMdTable(rows), 'text/markdown');
    if (targetId === 'html') return finalizeText(`${stem}.html`, rowsToHtmlTable(rows, stem), 'text/html');
  }

  // --- TEXT / MARKDOWN / HTML / DATA ---
  const rawText = await readInputText(input);

  if (cat === 'md') {
    if (targetId === 'html') return finalizeText(`${stem}.html`, wrapHtmlDoc(stem, mdToHtml(rawText)), 'text/html');
    if (targetId === 'txt') {
      const plain = rawText.replace(/^#{1,6}\s+/gm, '').replace(/[*_`~]/g, '');
      return finalizeText(`${stem}.txt`, plain, 'text/plain');
    }
    if (targetId === 'pdf') {
      const plain = rawText.replace(/^#{1,6}\s+/gm, '').replace(/[*_`~]/g, '');
      return finalizeBytes(`${stem}.pdf`, buildTextPdf(plain, stem), 'application/pdf', { previewText: plain.slice(0, 1200) });
    }
  }

  if (cat === 'html') {
    if (targetId === 'txt') {
      const doc = new DOMParser().parseFromString(rawText, 'text/html');
      doc.querySelectorAll('script,style').forEach((e) => e.remove());
      return finalizeText(`${stem}.txt`, (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim(), 'text/plain');
    }
    if (targetId === 'md') return finalizeText(`${stem}.md`, htmlToMarkdown(rawText), 'text/markdown');
    if (targetId === 'pdf') {
      const doc = new DOMParser().parseFromString(rawText, 'text/html');
      doc.querySelectorAll('script,style').forEach((e) => e.remove());
      const plain = (doc.body.textContent ?? '').trim();
      return finalizeBytes(`${stem}.pdf`, buildTextPdf(plain, stem), 'application/pdf', { previewText: plain.slice(0, 1200) });
    }
  }

  if (cat === 'text') {
    if (targetId === 'pdf') return finalizeBytes(`${stem}.pdf`, buildTextPdf(rawText, stem), 'application/pdf', { previewText: rawText.slice(0, 1200) });
    if (targetId === 'html') return finalizeText(`${stem}.html`, wrapHtmlDoc(stem, `<pre>${escHtml(rawText)}</pre>`), 'text/html');
    if (targetId === 'md') return finalizeText(`${stem}.md`, rawText, 'text/markdown');
    if (targetId === 'json') return finalizeText(`${stem}.json`, JSON.stringify(rawText.split(/\r?\n/), null, 2), 'application/json');
  }

  if (cat === 'json') {
    const parsed = JSON.parse(rawText) as unknown;
    const rows = objectsToRows(parsed);
    if (targetId === 'csv') return finalizeText(`${stem}.csv`, rowsToDelim(rows, ','), 'text/csv');
    if (targetId === 'tsv') return finalizeText(`${stem}.tsv`, rowsToDelim(rows, '\t'), 'text/tab-separated-values');
    if (targetId === 'yaml') return finalizeText(`${stem}.yaml`, toYaml(parsed), 'text/yaml');
    if (targetId === 'xml') return finalizeText(`${stem}.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<root>\n${jsonToXml(parsed)}\n</root>`, 'application/xml');
    if (targetId === 'md') return finalizeText(`${stem}.md`, rowsToMdTable(rows), 'text/markdown');
    if (targetId === 'html') return finalizeText(`${stem}.html`, rowsToHtmlTable(rows, stem), 'text/html');
    if (targetId === 'txt') return finalizeText(`${stem}.txt`, JSON.stringify(parsed, null, 2), 'text/plain');
    if (targetId === 'json-min') return finalizeText(`${stem}.min.json`, JSON.stringify(parsed), 'application/json');
  }

  if (cat === 'csv' || cat === 'tsv') {
    const rows = parseCsvRows(rawText, cat === 'tsv' ? '\t' : ',');
    if (targetId === 'json') return finalizeText(`${stem}.json`, JSON.stringify(rowsToObjects(rows), null, 2), 'application/json');
    if (targetId === 'csv') return finalizeText(`${stem}.csv`, rowsToDelim(rows, ','), 'text/csv');
    if (targetId === 'tsv') return finalizeText(`${stem}.tsv`, rowsToDelim(rows, '\t'), 'text/tab-separated-values');
    if (targetId === 'yaml') return finalizeText(`${stem}.yaml`, toYaml(rowsToObjects(rows)), 'text/yaml');
    if (targetId === 'md') return finalizeText(`${stem}.md`, rowsToMdTable(rows), 'text/markdown');
    if (targetId === 'html') return finalizeText(`${stem}.html`, rowsToHtmlTable(rows, stem), 'text/html');
    if (targetId === 'xml') return finalizeText(`${stem}.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<rows>\n${jsonToXml(rowsToObjects(rows), 'row')}\n</rows>`, 'application/xml');
    if (targetId === 'pdf') return finalizeBytes(`${stem}.pdf`, buildTextPdf(rowsToMdTable(rows), stem), 'application/pdf', { previewText: rowsToMdTable(rows).slice(0, 1200) });
  }

  if (cat === 'yaml') {
    const parsed = parseSimpleYaml(rawText);
    if (targetId === 'json') return finalizeText(`${stem}.json`, JSON.stringify(parsed, null, 2), 'application/json');
    if (targetId === 'txt') return finalizeText(`${stem}.txt`, rawText, 'text/plain');
  }

  if (cat === 'xml') {
    const doc = new DOMParser().parseFromString(rawText, 'application/xml');
    if (targetId === 'json') {
      return finalizeText(`${stem}.json`, JSON.stringify({ [doc.documentElement.tagName]: xmlNodeToJson(doc.documentElement) }, null, 2), 'application/json');
    }
    if (targetId === 'txt') return finalizeText(`${stem}.txt`, (doc.documentElement.textContent ?? '').replace(/\s+/g, ' ').trim(), 'text/plain');
    if (targetId === 'html') return finalizeText(`${stem}.html`, wrapHtmlDoc(stem, `<pre>${escHtml(rawText)}</pre>`), 'text/html');
  }

  throw new Error(`Conversion from .${srcExt} to ${targetId.toUpperCase()} is not supported yet.`);
}
