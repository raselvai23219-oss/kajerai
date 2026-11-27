/** Browser-safe presets and prompt construction shared with contract tests. */
export const SIZES: Record<string, { w: number; h: number; label: string }> = {
  passport: { w: 45, h: 55, label: "45x55mm passport photo" },
  stamp: { w: 25, h: 32, label: "25x32mm stamp size photo" },
  visa: { w: 51, h: 51, label: "51x51mm (2x2 inch) visa photo" },
  dual: { w: 90, h: 55, label: "90x55mm dual/couple photo sheet" },
};
export const CLOTHING: Record<string, string> = {
  "men-suit": "a formal men's black suit with white shirt and tie",
  "men-jacket": "a smart men's jacket over a collared shirt",
  "men-tshirt": "a clean plain men's t-shirt",
  "men-panjabi": "a traditional men's panjabi",
  "women-sari": "an elegant women's sari",
  "women-hijab": "a neat women's hijab with modest formal attire",
  "women-kameez": "a women's salwar kameez",
};
export const QUALITY: Record<string, string> = {
  low: "standard clarity",
  medium: "high clarity with clean detail",
  high: "maximum print clarity, sharp natural detail",
};

function text(payload: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const v = payload[key];
    if (typeof v === "string" && v.trim()) return v;
  }
  return "";
}
const keep = /^(none|original|keep|keep original|unchanged|preserve|keep-original|অপরিবর্তিত)$/i;

export function resolveQuality(value: unknown): "low" | "medium" | "high" {
  const normalized = typeof value === "string" ? value.trim().toLowerCase() : "";
  return normalized === "low" || normalized === "high" ? normalized : "medium";
}

export function resolveBackground(payload: Record<string, unknown>): { preserve: boolean; color: string | null } {
  const keys = ["background_color", "bg_color", "background", "backgroundColor", "bg"];
  if (keys.some((key) => typeof payload[key] === "string" && keep.test(String(payload[key]).trim()))) {
    return { preserve: true, color: null };
  }
  const color = text(payload, ...keys).trim();
  return { preserve: !color, color: color || null };
}

export function buildBackgroundInstruction(payload: Record<string, unknown>): string {
  const { preserve, color } = resolveBackground(payload);
  return preserve
    ? "Preserve the original background exactly: retain its objects, colours, texture and lighting. Do not replace, remove, blur, recolour or add a white backdrop. Face lighting edits must affect only the people, not their background. This background preservation rule overrides conflicting background edits in custom instructions."
    : `Requested background: solid ${color} with clean hair edges. Explicit keep/preserve instructions in the client prompt override this colour request.`;
}

export const FACE_LIGHTING_RULE = "FACE LIGHTING: Relight every face with soft, even studio key lighting plus gentle fill. If a face is dark, underexposed or shadowed, brighten it so the face is clear and well lit, remove harsh dark shadows on the face, and balance exposure between both sides of the face. Keep natural, healthy-looking skin with even tone, but never change the person's ethnicity, natural skin colour, identity or facial structure, and avoid overexposure or plastic-looking skin.";

export function buildPassportPrompt(payload: Record<string, unknown>): string {
  const prompt = text(payload, "prompt");
  const custom = text(payload, "custom_instructions", "instructions");
  const left = text(payload, "left_person_instructions");
  const right = text(payload, "right_person_instructions");
  const hasInstructions = Boolean(prompt || custom || left || right);
  const rawSize = (text(payload, "size", "photo_size", "sizeType") || "passport").trim().toLowerCase();
  const num = (...keys: string[]) => {
    for (const key of keys) {
      const v = parseFloat(String(payload[key] ?? ""));
      if (Number.isFinite(v) && v > 0) return v;
    }
    return 0;
  };
  let w = num("width_mm", "widthMm", "custom_width", "width", "w");
  let h = num("height_mm", "heightMm", "custom_height", "height", "h");
  const dims = /^(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/.exec(rawSize);
  if (dims && (!w || !h)) { w = Number(dims[1]); h = Number(dims[2]); }
  const size = SIZES[rawSize]?.label ?? (w && h ? `${w}x${h}mm custom photo` : "45x55mm passport photo");
  const framing = rawSize === "custom" && !w && !h && hasInstructions
    ? "Preserve the input composition, aspect ratio and ALL people; do not crop anyone out."
    : `Target ${size}. For one person centre the head and shoulders. For multiple people retain ALL people, their left/right order and safe margins; never turn a group into a single-person portrait.`;
  const rawClothing = text(payload, "clothing_option", "clothing", "clothingOption", "dress", "outfit", "attire", "clothes").trim();
  const normalized = rawClothing.toLowerCase().replace(/[\s_]+/g, "-");
  const alias = Object.keys(CLOTHING).find((k) => k.endsWith(`-${normalized}`));
  // Only exact presets/aliases expand; descriptions must never lose colour/pattern details.
  const outfit = CLOTHING[normalized] ?? (alias ? CLOTHING[alias] : undefined) ?? rawClothing;
  const clothing = !rawClothing || keep.test(rawClothing)
    ? "Preserve original clothing unless the custom instructions explicitly request an outfit edit."
    : `Clothing request: ${outfit}. Preserve every specified colour, check pattern, fabric and tie colour. Preset colours are defaults only; custom instructions override them.`;
  const background = buildBackgroundInstruction(payload);
  const quality = QUALITY[resolveQuality(payload["quality"])];
  return [
    "Edit the supplied photo. Return an edited image, not instructions for editing.",
    "IDENTITY RULE: Preserve every person's identity, face shape, age, skin tone, expression, hair and facial features. Do not swap faces, add/remove people or invent a new person. Keep the face tack-sharp and detailed at full resolution; no blur, smoothing or soft-focus. These rules always apply.",
    "PRIORITY: Follow the complete custom instructions below over generic document-photo defaults. Change only what is requested. Explicit keep/unchanged instructions override default clothing, background, framing and retouch. LEFT PERSON and RIGHT PERSON mean the viewer's left/right in the source image; apply each instruction ONLY to that person, never both. Do not mirror or reorder them.",
    framing, background, clothing,
    FACE_LIGHTING_RULE,
    hasInstructions ? "No unsolicited beauty retouch or facial reshaping." : "Correct exposure and white balance, gently remove blemishes; do not reshape facial features.",
    `Output quality: ${quality}.`,
    prompt ? `COMPLETE CLIENT PROMPT (verbatim):\n${prompt}` : "",
    custom ? `ADDITIONAL CLIENT INSTRUCTIONS (verbatim):\n${custom}` : "",
    left ? `LEFT PERSON INSTRUCTIONS (verbatim):\n${left}` : "",
    right ? `RIGHT PERSON INSTRUCTIONS (verbatim):\n${right}` : "",
  ].filter(Boolean).join("\n\n");
}