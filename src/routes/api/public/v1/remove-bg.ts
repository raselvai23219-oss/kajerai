import { createFileRoute } from "@tanstack/react-router";

import { corsHeaders, createEndpoint, requireImage, runImageModel } from "@/lib/gateway.server";

export const Route = createFileRoute("/api/public/v1/remove-bg")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      POST: createEndpoint("remove-bg", async (payload) => {
        const image = requireImage(payload);
        const dataUrl = await runImageModel(
          `Cut the main subject out of this photo with high-precision edges and return a PNG with a fully transparent background. ` +
            `Preserve fine hair strands, glasses and clothing edges exactly. Do not add any background, shadow, colour fill or border. ` +
            `Keep the subject pixels untouched.`,
          [image],
        );
        return { dataUrl };
      }),
    },
  },
});
