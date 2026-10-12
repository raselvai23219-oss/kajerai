import { createFileRoute } from "@tanstack/react-router";

import {
  CLOTHING,
  GatewayError,
  QUALITY,
  SIZES,
  corsHeaders,
  createEndpoint,
  requireImage,
  runImageModel,
} from "@/lib/gateway.server";

export const Route = createFileRoute("/api/public/v1/passport-photo")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      POST: createEndpoint("passport-photo", async (payload) => {
        const pick = (...keys: string[]) => {
          for (const k of keys) {
            const v = payload[k];
            if (typeof v === "string" && v.trim() && v.trim().toLowerCase() !== "none") return v.trim();
          }
          return "";
        };
        const image = requireImage(payload, payload["image"] ? "image" : payload["photo"] ? "photo" : "image");
        const rawSize = (pick("size", "photo_size", "sizeType") || "passport").toLowerCase();
        const background = pick("background_color", "bg_color", "background", "backgroundColor", "bg") || "#ffffff";
        const rawClothing = pick("clothing_option", "clothing", "clothingOption", "dress", "outfit", "attire", "clothes");
        const normClothing = rawClothing.toLowerCase().replace(/[\s_]+/g, "-");
        const clothing = CLOTHING[normClothing]
          ? normClothing
          : (Object.keys(CLOTHING).find((k) => k.endsWith("-" + normClothing) || normClothing.includes(k.split("-")[1]!)) ?? rawClothing);
        const quality = QUALITY[pick("quality").toLowerCase()] ?? QUALITY["high"];

        const num = (...keys: string[]) => {
          for (const k of keys) {
            const v = parseFloat(String(payload[k] ?? ""));
            if (v > 0) return v;
          }
          return 0;
        };
        // Accept many shapes: width_mm/height_mm, width/height, w/h, or size like "35x45"
        let w = num("width_mm", "widthMm", "custom_width", "width", "w");
        let h = num("height_mm", "heightMm", "custom_height", "height", "h");
        const dims = /^(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/.exec(rawSize);
        if (dims && (!w || !h)) {
          w = parseFloat(dims[1]!);
          h = parseFloat(dims[2]!);
        }

        let sizeLabel: string;
        const preset = SIZES[rawSize];
        if (preset && !(rawSize === "custom")) {
          sizeLabel = preset.label;
        } else if (w && h) {
          sizeLabel = `${w}x${h}mm custom photo`;
        } else {
          // Missing custom dimensions or unknown size: fall back to standard passport
          sizeLabel = SIZES["passport"]!.label;
        }

        const clothingText = clothing
          ? `MANDATORY CLOTHING CHANGE: completely remove the person's current clothes and dress them in ${CLOTHING[clothing] ?? clothing}. ` +
            `The new outfit must be clearly visible on the shoulders and chest, realistic, well fitted, with natural neckline. ` +
            `Keep the face, hair and skin tone exactly the same.`
          : "Keep the original clothing but make it look neat.";

        const dataUrl = await runImageModel(
          `Edit this portrait into a professional ${sizeLabel} for official documents. Apply ALL of these edits:\n` +
            `1. BACKGROUND: replace with a perfectly even solid ${background} colour, clean hair edges.\n` +
            `2. ${clothingText}\n` +
            `3. FACE RETOUCH: even skin tone, remove blemishes and shine, brighten eyes, correct exposure, white balance and colour, sharpen details.\n` +
            `4. FRAMING: centre the head, straight shoulders, head occupies ~70% of frame height, crop to the correct ${sizeLabel} aspect ratio.\n` +
            `5. Output at ${quality}. Do not change identity or facial features. Return only the edited image.`,
          [image],
        );
        return { dataUrl };
      }),
    },
  },
});
