export const MAX_IMAGES = 8;

export interface PendingImage {
  id: string;
  name: string;
  dataUrl: string;
  date: string;
}

function readAsDataUrl(file: File): Promise<string> {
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
    img.onerror = () => reject(new Error("No se pudo decodificar la imagen."));
    img.src = src;
  });
}

/**
 * Reads an image file and re-encodes it as JPEG (max `maxDim` px on the long side)
 * so phone photos stay small enough for vision APIs and for the vault.
 */
export async function compressImageFile(
  file: File,
  maxDim = 1800,
  quality = 0.82,
): Promise<string> {
  const looksLikeImage =
    file.type.startsWith("image/") ||
    /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(file.name);
  if (!looksLikeImage) throw new Error("El archivo no es una imagen.");

  const raw = await readAsDataUrl(file);
  try {
    const img = await loadImage(raw);
    const w0 = img.naturalWidth || img.width;
    const h0 = img.naturalHeight || img.height;
    if (!w0 || !h0) return raw;

    const scale = Math.min(1, maxDim / Math.max(w0, h0));
    const alreadySmall =
      scale === 1 && raw.length <= 1_200_000 && /^data:image\/(jpeg|webp)/.test(raw);
    if (alreadySmall) return raw;

    const w = Math.max(1, Math.round(w0 * scale));
    const h = Math.max(1, Math.round(h0 * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return raw;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const out = canvas.toDataURL("image/jpeg", quality);
    return out.startsWith("data:image/jpeg") && out.length > 64 ? out : raw;
  } catch {
    return raw;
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
