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
        const size = String(payload["size"] ?? "passport");
        const background = String(payload["background_color"] ?? "#ffffff");
        const clothing = payload["clothing_option"] ? String(payload["clothing_option"]) : "";
        const quality = QUALITY[String(payload["quality"] ?? "high")] ?? QUALITY["high"];

        let sizeLabel: string;
        if (size === "custom") {
          const w = Number(payload["width_mm"]);
          const h = Number(payload["height_mm"]);
          if (!w || !h) throw new GatewayError(400, "custom size requires width_mm and height_mm");
          sizeLabel = `${w}x${h}mm custom photo`;
        } else {
          const preset = SIZES[size];
          if (!preset) throw new GatewayError(400, `Unknown size "${size}"`);
          sizeLabel = preset.label;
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
