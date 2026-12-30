export const MAX_IMAGES = 8;

export interface PendingImage {
  id: string;
  name: string;
  dataUrl: string;
  date: string;
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string") resolve(result);
      else reject(new Error("No se pudo leer el archivo."));
    };
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(tr("No se pudo decodificar la imagen.")));
    img.src = src;
  });
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

/**
 * Decodes the file without a base64 copy in RAM when the WebView supports
 * createImageBitmap (Chromium/Android); falls back to an object URL + <img>.
 */
async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // fall through to <img> decoding
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function canvasToJpegDataUrl(canvas: HTMLCanvasElement, quality: number): Promise<string> {
  return new Promise((resolve) => {
    const fallback = (): void => resolve(canvas.toDataURL("image/jpeg", quality));
    if (typeof canvas.toBlob !== "function") {
      fallback();
      return;
    }
    try {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            fallback();
            return;
          }
          readAsDataUrl(blob).then(resolve, fallback);
        },
        "image/jpeg",
        quality,
      );
    } catch {
      fallback();
    }
  });
}

/**
 * Reads an image file and re-encodes it as JPEG (max `maxDim` px on the long side)
 * so phone photos stay small enough for vision APIs and for the vault. Keeps a
 * single decoded copy in memory and releases it as soon as the canvas is drawn.
 */
export async function compressImageFile(
  file: File,
  maxDim = 1800,
  quality = 0.82,
): Promise<string> {
  const looksLikeImage =
    file.type.startsWith("image/") ||
    /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(file.name);
  if (!looksLikeImage) throw new Error(tr("El archivo no es una imagen."));

  let decoded: DecodedImage;
  try {
    decoded = await decodeImage(file);
  } catch {
    return readAsDataUrl(file);
  }

  try {
    const { source, width: w0, height: h0 } = decoded;
    if (!w0 || !h0) return await readAsDataUrl(file);

    const scale = Math.min(1, maxDim / Math.max(w0, h0));
    const alreadySmall =
      scale === 1 && file.size <= 900_000 && /^image\/(jpeg|webp)$/i.test(file.type);
    if (alreadySmall) return await readAsDataUrl(file);

    const w = Math.max(1, Math.round(w0 * scale));
    const h = Math.max(1, Math.round(h0 * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return await readAsDataUrl(file);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(source, 0, 0, w, h);
    const out = await canvasToJpegDataUrl(canvas, quality);
    canvas.width = 0;
    canvas.height = 0;
    return out.startsWith("data:image/jpeg") && out.length > 64 ? out : await readAsDataUrl(file);
  } finally {
    decoded.release();
  }
}

export function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const comma = dataUrl.indexOf(",");
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export function dataUrlExtension(dataUrl: string): string {
  const match = /^data:image\/([a-zA-Z0-9.+-]+)/.exec(dataUrl);
  const mime = match ? match[1].toLowerCase() : "jpeg";
  if (mime === "jpeg" || mime === "jpg") return "jpg";
  if (mime === "png") return "png";
  if (mime === "webp") return "webp";
  if (mime === "heic" || mime === "heif") return "heic";
  return "jpg";
}
import { tr } from "./i18n";
