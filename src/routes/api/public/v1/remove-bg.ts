import { createFileRoute } from "@tanstack/react-router";

import { corsHeaders, createEndpoint, requireImage, runImageModel } from "@/lib/gateway.server";
import { requireTransparentPng } from "@/lib/image-response";

// Single AI call: GPT Image returns a transparent PNG directly (no separate mask request).
export const Route = createFileRoute("/api/public/v1/remove-bg")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      POST: createEndpoint("remove-bg", async (payload) => {
        const image = requireImage(payload);
        const dataUrl = await runImageModel(
          "Remove the background completely and return the same photo with a fully transparent background. " +
            "Keep every person exactly as they are: identical face, identity, skin tone, hair, clothing, framing and sharpness. " +
            "Clean, precise hair and edge cutout. Do not add shadows, borders or new elements.",
          [image],
          { transparent: true, quality: payload["quality"] },
        );
        requireTransparentPng(dataUrl);
        return { dataUrl };
      }),
    },
  },
});
