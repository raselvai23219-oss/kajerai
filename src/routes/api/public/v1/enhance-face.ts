import { createFileRoute } from "@tanstack/react-router";

import { QUALITY, corsHeaders, createEndpoint, requireImage, runImageModel } from "@/lib/gateway.server";
import { resolveQuality } from "@/lib/photo-contract";

export const Route = createFileRoute("/api/public/v1/enhance-face")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      POST: createEndpoint("enhance-face", async (payload) => {
        const image = requireImage(payload);
        const quality = QUALITY[resolveQuality(payload["quality"])];
        const dataUrl = await runImageModel(
          `Upscale and restore this portrait at ${quality}. Recover realistic skin texture and pores, sharpen the eyes, ` +
            `eyelashes, eyebrows and hair strands, remove noise, blur and compression artefacts, and balance lighting and colour. ` +
            `Keep the person's identity, facial structure, age, skin tone and expression exactly the same. No beautification or reshaping.`,
          [image],
          { quality: payload["quality"] },
        );
        return { dataUrl };
      }),
    },
  },
});
