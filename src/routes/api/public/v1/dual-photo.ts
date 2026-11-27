import { createFileRoute } from "@tanstack/react-router";

import { corsHeaders, createEndpoint, requireImage, runImageModel } from "@/lib/gateway.server";
import { buildBackgroundInstruction } from "@/lib/photo-contract";

export const Route = createFileRoute("/api/public/v1/dual-photo")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      POST: createEndpoint("dual-photo", async (payload) => {
        const first = requireImage(payload, "image_1");
        const second = requireImage(payload, "image_2");
        const background = buildBackgroundInstruction(payload);

        const dataUrl = await runImageModel(
          `Combine these two portraits into a single 90x55mm landscape dual/couple passport photo sheet at 300 DPI. ` +
            `Place both people side by side as two equally sized, perfectly aligned passport portraits, ` +
            `with matching head size, eye line and exposure. ${background} ` +
            `Add a small safe margin and edge bleed around the canvas so nothing important is lost when the sheet is trimmed. ` +
            `Keep both faces unchanged and sharp.`,
          [first, second],
          { quality: payload["quality"] },
        );
        return { dataUrl };
      }),
    },
  },
});
