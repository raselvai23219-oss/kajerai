import { decode, encode } from "fast-png";
import { expect, it } from "vitest";
import { applySubjectMatte } from "./background-matte";
import { imageBytes } from "./image-response";

function png(width: number, height: number, data: Uint8Array) {
  return `data:image/png;base64,${btoa(String.fromCharCode(...encode({ width, height, channels: 4, data })))}`;
}
it("keeps original RGB and writes transparent background alpha", () => {
  const source = new Uint8Array(32 * 32 * 4);
  const mask = new Uint8Array(source.length);
  for (let i = 0; i < 32 * 32; i++) {
    source.set([70, 130, 190, 255], i * 4);
    const v = i % 32 < 16 ? 0 : 255;
    mask.set([v, v, v, 255], i * 4);
  }
  const output = decode(imageBytes(applySubjectMatte(png(32, 32, source), png(32, 32, mask))).bytes);
  expect(Array.from(output.data.slice(0, 4))).toEqual([70, 130, 190, 0]);
  expect(Array.from(output.data.slice(16 * 4, 16 * 4 + 4))).toEqual([70, 130, 190, 255]);
});
it("rejects an all-white mask rather than reporting a cutout success", () => {
  const p = png(32, 32, new Uint8Array(4096).fill(255));
  expect(() => applySubjectMatte(p, p)).toThrow(/No usable/);
});