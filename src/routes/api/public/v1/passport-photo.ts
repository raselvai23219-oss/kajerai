import { createFileRoute } from "@tanstack/react-router";

import { corsHeaders, createEndpoint, requireImage, runImageModel } from "@/lib/gateway.server";
import { buildPassportPrompt } from "@/lib/photo-contract";

export const Route = createFileRoute("/api/public/v1/passport-photo")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      POST: createEndpoint("passport-photo", async (payload) => {
        const image = requireImage(payload, payload["image"] ? "image" : payload["photo"] ? "photo" : "image");
        const dataUrl = await runImageModel(buildPassportPrompt(payload), [image], { quality: payload["quality"] });
        return { dataUrl };
      }),
    },
  },
});
