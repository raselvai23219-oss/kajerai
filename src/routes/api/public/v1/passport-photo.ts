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
        const image = requireImage(payload);
        const rawSize = String(payload["size"] ?? "passport").trim().toLowerCase();
        const background = String(payload["background_color"] ?? "#ffffff");
        const clothing = payload["clothing_option"] ? String(payload["clothing_option"]) : "";
        const quality = QUALITY[String(payload["quality"] ?? "high")] ?? QUALITY["high"];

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
          ? `Replace the clothing with ${CLOTHING[clothing] ?? clothing}, keeping the face, hair and skin tone unchanged.`
          : "Keep the original clothing.";

        const dataUrl = await runImageModel(
          `Create a professional ${sizeLabel} for official documents from this portrait. ` +
            `Replace the background with a perfectly even solid ${background} background. ` +
            `${clothingText} Centre the head, keep neutral expression, correct exposure and colour, ` +
            `straight shoulders and the correct head-to-frame ratio for official photo standards. ` +
            `Output at ${quality}. Do not change identity or facial features.`,
          [image],
        );
        return { dataUrl };
      }),
    },
  },
});
