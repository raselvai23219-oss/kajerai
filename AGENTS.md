<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep photo presets and passport prompt construction in the browser-safe photo contract module, so legacy aliases and new instructions share testable logic without importing server code into the portal.
- Use the AI Gateway SDK inside server processing functions, preserving the existing model; never automatically replay text-only refusals because another call may incur charges without producing an image.
- Validate generated image data before storage and require real PNG transparency for background removal, so an upstream HTTP 200 is not mistaken for a completed edit.

- Image edits run as one AI call (default engine GPT Image 2.5 Sunburst; admin may switch to Gemini); background removal requests a transparent PNG directly, never a separate mask call, to keep credit cost per photo low.
- Send only parameters the selected image model accepts, and keep the edit request type-checked rather than cast to any type, so an unsupported parameter fails the typecheck instead of the live call.
- Resolve quality and background intent in the browser-safe photo contract; pass request quality through every image endpoint to the SDK (medium fallback), and preserve unspecified/original backgrounds rather than injecting a white backdrop.
