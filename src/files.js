import fs from "node:fs";
import path from "node:path";

export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

const EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "image/heif": ".heif",
  "image/avif": ".avif",
  "image/bmp": ".bmp",
  "image/tiff": ".tif",
};

const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs"]);
const AVIF_BRANDS = new Set(["avif", "avis"]);

export function sniffImage(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "image/png";
  }
  const gif = buffer.subarray(0, 6).toString("ascii");
  if (gif === "GIF87a" || gif === "GIF89a") return "image/gif";
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (buffer[0] === 0x42 && buffer[1] === 0x4d) return "image/bmp";
  const tiff = buffer.subarray(0, 4).toString("ascii");
  if (tiff === "II*\u0000" || tiff === "MM\u0000*") return "image/tiff";
  if (buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("ascii").toLowerCase();
    const box = buffer.subarray(8, Math.min(buffer.length, 80)).toString("ascii").toLowerCase();
    // AVIF shares the mif1 compatible brand with HEIF, so check it first.
    if (AVIF_BRANDS.has(brand) || box.includes("avif") || box.includes("avis")) return "image/avif";
    if (HEIC_BRANDS.has(brand) || box.includes("heic") || box.includes("heix") || box.includes("hevc") || box.includes("heim")) {
      return "image/heic";
    }
    if (brand === "heif" || brand === "mif1" || brand === "msf1" || box.includes("heif") || box.includes("mif1") || box.includes("msf1")) {
      return "image/heif";
    }
  }
  return null;
}

export function extensionFor(mime) {
  return EXT[mime] || "";
}

export function cleanOriginalName(name) {
  const base = path.basename(String(name || "photo")).replace(/[^\w.\- ()]+/g, "").trim();
  return (base || "photo").slice(0, 120);
}

export function readHeader(filePath) {
  const handle = fs.openSync(filePath, "r");
  try {
    const buffer = Buffer.alloc(80);
    const bytes = fs.readSync(handle, buffer, 0, 80, 0);
    return buffer.subarray(0, bytes);
  } finally {
    fs.closeSync(handle);
  }
}
