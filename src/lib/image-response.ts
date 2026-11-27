import { decode, convertIndexedToRgb } from "fast-png";

export class GatewayError extends Error {
  constructor(public status: number, message: string, public code = "request_failed") {
    super(message);
  }
}

export function imageBytes(dataUrl: string): { bytes: Uint8Array; mime: string } {
  const match = /^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
  if (!match?.[1] || !match[2]) throw new GatewayError(502, "Image engine returned an invalid image", "invalid_image");
  try {
    const binary = atob(match[2].replace(/\s/g, ""));
    return { bytes: Uint8Array.from(binary, (c) => c.charCodeAt(0)), mime: match[1].toLowerCase() };
  } catch {
    throw new GatewayError(502, "Image engine returned invalid base64", "invalid_image");
  }
}

export function readDimensions(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 8 < bytes.length) {
      if (bytes[i] !== 0xff) { i++; continue; }
      const marker = bytes[i + 1];
      if (marker === undefined || marker === 0xda || marker === 0xd9) break;
      if (marker === 0xff) { i++; continue; }
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: view.getUint16(i + 5), width: view.getUint16(i + 7) };
      }
      const length = view.getUint16(i + 2);
      if (length < 2 || i + 2 + length > bytes.length) break;
      i += 2 + length;
    }
  }
  return { width: 0, height: 0 };
}

export function requireGeneratedImage(message: {
  images?: { image_url: { url: string } }[];
  content?: string | null;
  refusal?: string | null;
} | undefined): string {
  const url = message?.images?.[0]?.image_url.url;
  if (!url) {
    const reason = message?.refusal || message?.content;
    if (reason?.trim()) {
      throw new GatewayError(422, `Image engine could not complete this edit: ${reason.trim().slice(0, 700)}`, "image_not_generated");
    }
    throw new GatewayError(502, "Image engine returned no image or explanation", "image_not_generated");
  }
  const { bytes } = imageBytes(url);
  const { width, height } = readDimensions(bytes);
  if (!width || !height) throw new GatewayError(502, "Image engine returned unreadable image data", "invalid_image");
  return url;
}

export function requireTransparentPng(dataUrl: string): void {
  const { bytes, mime } = imageBytes(dataUrl);
  if (mime !== "image/png") throw new GatewayError(502, "Background removal did not return a transparent PNG", "transparency_missing");
  try {
    const png = decode(bytes);
    if (png.width * png.height > 20_000_000) throw new Error("Image too large");
    const channels = png.palette ? (png.palette[0]?.length ?? 3) : png.channels;
    const data = png.palette ? convertIndexedToRgb(png) : png.data;
    const max = !png.palette && png.depth === 16 ? 65535 : 255;
    if (channels === 2 || channels === 4) {
      for (let i = channels - 1; i < data.length; i += channels) {
        const alpha = data[i];
        if (alpha !== undefined && alpha < max) return;
      }
    }
  } catch {
    throw new GatewayError(502, "Background removal returned an unreadable PNG", "invalid_image");
  }
  throw new GatewayError(502, "Image engine returned an opaque image instead of a transparent cutout. No successful cutout was produced.", "transparency_missing");
}