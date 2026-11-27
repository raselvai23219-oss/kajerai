import { createFileRoute } from "@tanstack/react-router";

import { corsHeaders, createEndpoint, requireImage, runImageModel } from "@/lib/gateway.server";
import { requireTransparentPng } from "@/lib/image-response";
import { applySubjectMatte } from "@/lib/background-matte";

export const Route = createFileRoute("/api/public/v1/remove-bg")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) }),
      POST: createEndpoint("remove-bg", async (payload) => {
        const image = requireImage(payload);
        const mask = await runImageModel(
          `Return ONLY a grayscale segmentation MASK image for this exact input photo, NOT an edited colour photograph. ` +
            `Keep precisely the same dimensions, framing and subject positions. Every subject/person pixel must be PURE WHITE; every background pixel PURE BLACK. ` +
            `Preserve all people and clothing, glasses, hair strands and edges in the mask. Use gray only for anti-aliased edge pixels. ` +
            `No text, no borders, no shadows, no checkerboard, no colour. This is a black-and-white alpha matte to apply to the ORIGINAL photo.`,
          [image],
        );
        const dataUrl = applySubjectMatte(image, mask);
        requireTransparentPng(dataUrl);
        return { dataUrl };
      }),
    },
  },
});
