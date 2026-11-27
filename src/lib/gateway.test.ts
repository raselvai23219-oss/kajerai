import { encode } from "fast-png";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@lovable.dev/ai-gateway", async (original) => {
  const module = await original<typeof import("@lovable.dev/ai-gateway")>();
  return { ...module, generateChatCompletion: vi.fn() };
});
vi.mock("./engine-setting.server", () => ({ getImageEngine: async () => "gemini" }));
import { generateChatCompletion } from "@lovable.dev/ai-gateway";
import { readPayload, requireImage, runImageModel } from "./gateway.server";

beforeEach(() => vi.clearAllMocks());

it("sends the entire prompt to the actual image engine call", async () => {
  const bytes = encode({ width: 32, height: 32, channels: 4, data: new Uint8Array(4096).fill(255) });
  const url = `data:image/png;base64,${btoa(String.fromCharCode(...bytes))}`;
  vi.mocked(generateChatCompletion).mockResolvedValue({
    choices: [{ index: 0, finish_reason: "stop", logprobs: null, message: { role: "assistant", content: null, images: [{ type: "image_url", image_url: { url } }] } }],
    id: "test-image", model: "google/gemini-3.1-flash-image", object: "chat.completion", created: 0,
  });
  const prompt = "Green checked suit, red tie. Preserve identity. LEFT PERSON only.";
  expect(await runImageModel(prompt, [url])).toBe(url);
  expect(generateChatCompletion).toHaveBeenCalledWith(expect.objectContaining({
    messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url } }] }],
  }));
});
it("does not retry text-only refusals", async () => {
  vi.mocked(generateChatCompletion).mockResolvedValue({
    choices: [{ index: 0, finish_reason: "stop", logprobs: null, message: { role: "assistant", content: "No subject" } }],
    id: "test-refusal", model: "google/gemini-3.1-flash-image", object: "chat.completion", created: 0,
  });
  await expect(runImageModel("Remove background", ["image"])).rejects.toMatchObject({ status: 422 });
  expect(generateChatCompletion).toHaveBeenCalledTimes(1);
});
it("malformed JSON returns 400 rather than 500", async () => {
  await expect(readPayload(new Request("https://example.test", { method: "POST", body: "{" }))).rejects.toMatchObject({ status: 400 });
});
it("preserves the full accepted prompt and unknown legacy fields", async () => {
  const payload = { prompt: "Green checks, red tie\nKeep original background", dress: "suit", photo_size: "35x45" };
  expect(await readPayload(new Request("https://example.test", { method: "POST", body: JSON.stringify(payload) }))).toEqual(payload);
});
it("rejects oversized prompts instead of silently truncating", async () => {
  await expect(readPayload(new Request("https://example.test", { method: "POST", body: JSON.stringify({ prompt: "a".repeat(32001) }) }))).rejects.toMatchObject({ status: 400 });
});
it("rejects the 1x1 dummy used in the failed live remove-bg request", () => {
  expect(() => requireImage({ image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=" })).toThrow(/at least 32x32/);
});