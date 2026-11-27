import { decode, encode, convertIndexedToRgb } from "fast-png";
import { decode as decodeJpeg } from "jpeg-js";
import { GatewayError, imageBytes } from "./image-response";

function rgba(dataUrl: string) {
  const { bytes, mime } = imageBytes(dataUrl);
  if (mime.includes("jp")) return decodeJpeg(bytes, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 20, maxMemoryUsageInMB: 256 });
  const png = decode(bytes);
  const channels = png.palette ? png.palette[0]?.length ?? 3 : png.channels;
  const input = png.palette ? convertIndexedToRgb(png) : png.data;
  const data = new Uint8Array(png.width * png.height * 4);
  const scale = !png.palette && png.depth === 16 ? 257 : 1;
  for (let i = 0; i < png.width * png.height; i++) {
    const offset = i * channels;
    const gray = (input[offset] ?? 0) / scale;
    data[i * 4] = gray;
    data[i * 4 + 1] = channels < 3 ? gray : (input[offset + 1] ?? 0) / scale;
    data[i * 4 + 2] = channels < 3 ? gray : (input[offset + 2] ?? 0) / scale;
    data[i * 4 + 3] = channels === 2 || channels === 4 ? (input[offset + channels - 1] ?? 0) / scale : 255;
  }
  return { width: png.width, height: png.height, data };
}

/** Apply the generated segmentation mask to original RGB pixels; never use generated subject pixels. */
export function applySubjectMatte(sourceUrl: string, maskUrl: string): string {
  const source = rgba(sourceUrl);
  const mask = rgba(maskUrl);
  if (Math.abs(source.width / source.height - mask.width / mask.height) > 0.025) {
    throw new GatewayError(502, "Background mask changed the source framing", "invalid_mask");
  }
  let background = 0, foreground = 0;
  const alphaAt = (x: number, y: number) => {
    const offset = (y * mask.width + x) * 4;
    const r = mask.data[offset] ?? 0, g = mask.data[offset + 1] ?? 0, b = mask.data[offset + 2] ?? 0;
    if (Math.max(r, g, b) - Math.min(r, g, b) > 45) throw new GatewayError(502, "Image engine did not return a grayscale subject mask", "invalid_mask");
    return (r + g + b) / 3;
  };
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const mx = Math.min(mask.width - 1, x * mask.width / source.width);
      const my = Math.min(mask.height - 1, y * mask.height / source.height);
      const x0 = Math.floor(mx), y0 = Math.floor(my);
      const x1 = Math.min(mask.width - 1, x0 + 1), y1 = Math.min(mask.height - 1, y0 + 1);
      const dx = mx - x0, dy = my - y0;
      const value = alphaAt(x0, y0) * (1 - dx) * (1 - dy) + alphaAt(x1, y0) * dx * (1 - dy) + alphaAt(x0, y1) * (1 - dx) * dy + alphaAt(x1, y1) * dx * dy;
      const alpha = value < 8 ? 0 : value > 247 ? 255 : Math.round(value);
      if (alpha === 0) background++;
      if (alpha === 255) foreground++;
      const offset = (y * source.width + x) * 4 + 3;
      source.data[offset] = Math.round(alpha * (source.data[offset] ?? 255) / 255);
    }
  }
  const pixels = source.width * source.height;
  if (background < pixels * 0.005 || foreground < pixels * 0.005) {
    throw new GatewayError(422, "No usable foreground/background separation was produced", "invalid_mask");
  }
  const output = encode({ ...source, channels: 4 });
  let binary = "";
  for (const byte of output) binary += String.fromCharCode(byte);
  return `data:image/png;base64,${btoa(binary)}`;
}