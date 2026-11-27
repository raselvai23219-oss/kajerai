import { encode } from "fast-png";
import { describe, expect, it } from "vitest";
import { GatewayError, requireGeneratedImage, requireTransparentPng } from "./image-response";

function png(alpha: number) {
  const bytes = encode({ width: 32, height: 32, channels: 4, data: new Uint8Array(32 * 32 * 4).fill(alpha) });
  return `data:image/png;base64,${btoa(String.fromCharCode(...bytes))}`;
}
describe("engine output validation", () => {
  it("returns real image data on success", () => {
    const url = png(255);
    expect(requireGeneratedImage({ images: [{ image_url: { url } }] })).toBe(url);
  });
  it("does not treat upstream text-only 200 as success", () => {
    try {
      requireGeneratedImage({ content: "No discernible subject in the image" });
      expect.fail("A text-only response must fail");
    } catch (e) {
      expect(e).toBeInstanceOf(GatewayError);
      if (!(e instanceof GatewayError)) throw e;
      expect(e.status).toBe(422);
      expect(e.message).toContain("No discernible subject");
    }
  });
  it("uses 502 for missing image without explanation", () => {
    try { requireGeneratedImage(undefined); expect.fail("Missing image must fail"); }
    catch (e) { expect(e).toMatchObject({ status: 502, code: "image_not_generated" }); }
  });
  it("rejects malformed image bytes rather than returning fake success", () => {
    expect(() => requireGeneratedImage({ images: [{ image_url: { url: "data:image/png;base64,aGVsbG8=" } }] })).toThrow();
  });
  it("accepts real transparent pixels for remove-bg", () => {
    expect(() => requireTransparentPng(png(0))).not.toThrow();
  });
  it("rejects opaque output for remove-bg", () => {
    expect(() => requireTransparentPng(png(255))).toThrow(/opaque/);
  });
});