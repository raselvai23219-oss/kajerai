import { describe, expect, it } from "vitest";
import { buildPassportPrompt, resolveBackground, resolveQuality } from "./photo-contract";

describe("passport request compatibility", () => {
  it("keeps the complete customer prompt including green checks, red tie and extra instructions", () => {
    const prompt = "সবুজ চেকের স্যুট ও লাল টাই। Keep original background. Add a white pocket square, leave the face unchanged.\nDo not crop.";
    expect(buildPassportPrompt({ prompt, size: "custom", clothing_option: "men-suit" })).toContain(prompt);
  });
  it("retains free-form clothing descriptions without collapsing them to black suit", () => {
    const p = buildPassportPrompt({ clothing_option: "green checked suit with red tie" });
    expect(p).toContain("Clothing request: green checked suit with red tie");
    expect(p).not.toContain("black suit");
  });
  it("keeps original clothing for none", () => {
    expect(buildPassportPrompt({ clothing_option: "none" })).toContain("Preserve original clothing");
  });
  it("keeps original background instead of forcing white for unchanged", () => {
    const p = buildPassportPrompt({ background_color: "unchanged" });
    expect(resolveBackground({ background_color: "unchanged" })).toEqual({ preserve: true, color: null });
    expect(p).not.toContain("solid #ffffff");
  });
  it("preserves both separate left and right requests", () => {
    const left = "Green checked suit, red tie";
    const right = "Navy jacket, blue tie";
    const p = buildPassportPrompt({ size: "custom", left_person_instructions: left, right_person_instructions: right });
    expect(p).toContain(`LEFT PERSON INSTRUCTIONS (verbatim):\n${left}`);
    expect(p).toContain(`RIGHT PERSON INSTRUCTIONS (verbatim):\n${right}`);
    expect(p).toContain("do not crop anyone out");
    expect(p).toContain("Do not swap faces");
  });
  it("custom with prompt but no dimensions preserves composition", () => {
    expect(buildPassportPrompt({ size: "custom", prompt: "Keep both people" })).toContain("Preserve the input composition, aspect ratio and ALL people");
  });
  it("legacy custom without dimensions/instructions retains 45x55 fallback", () => {
    expect(buildPassportPrompt({ size: "custom" })).toContain("Target 45x55mm passport photo");
  });
  it("keeps Playground numeric custom dimensions", () => {
    expect(buildPassportPrompt({ size: "custom", width_mm: 35, height_mm: 45 })).toContain("Target 35x45mm custom photo");
  });
  it("keeps legacy size strings and clothing aliases", () => {
    const p = buildPassportPrompt({ photo_size: "35x45", dress: "suit", bg_color: "#00ff00" });
    expect(p).toContain("Target 35x45mm custom photo");
    expect(p).toContain("black suit with white shirt and tie");
    expect(p).toContain("solid #00ff00");
  });
  it("retains additional instructions verbatim alongside the main prompt", () => {
    const p = buildPassportPrompt({ prompt: "Edit jacket", custom_instructions: "Keep the name badge unchanged." });
    expect(p).toContain("Edit jacket");
    expect(p).toContain("Keep the name badge unchanged.");
  });
});

describe("requested image settings", () => {
  it("defaults omitted quality to medium", () => {
    expect(resolveQuality(undefined)).toBe("medium");
  });
  it.each(["low", "medium", "high"] as const)("retains requested %s quality", (quality) => {
    expect(resolveQuality(quality)).toBe(quality);
  });
  it("normalizes quality and safely defaults unsupported values", () => {
    expect(resolveQuality(" HIGH ")).toBe("high");
    expect(resolveQuality("ultra")).toBe("medium");
  });
  it.each([{}, { background_color: "" }, { background_color: "   " }])("preserves omitted or blank background %j", (payload) => {
    expect(resolveBackground(payload)).toEqual({ preserve: true, color: null });
  });
  it.each(["original", "অপরিবর্তিত"])("honours background %s even alongside a colour", (background) => {
    expect(resolveBackground({ background, background_color: "#ffffff" })).toEqual({ preserve: true, color: null });
  });
  it("changes background only when a colour is supplied", () => {
    expect(resolveBackground({ background_color: "#00ff00" })).toEqual({ preserve: false, color: "#00ff00" });
  });
  it("retains legacy background colour aliases", () => {
    expect(resolveBackground({ bg_color: "#00ff00" })).toEqual({ preserve: false, color: "#00ff00" });
  });
});
import { buildPassportPrompt as bpp, FACE_LIGHTING_RULE as FLR } from "./photo-contract";
import { it as it2, expect as ex2 } from "vitest";
it2("always asks for studio key lighting on dark faces", () => {
  ex2(bpp({ size: "passport" } as never)).toContain(FLR);
  ex2(bpp({ size: "custom", prompt: "keep clothing" } as never)).toContain("studio key lighting");
});
