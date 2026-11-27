# Kajer AI editing compatibility

- [x] Forward requested image quality on all four endpoints to OpenAI, default medium; preserve blank/original backgrounds. All 39 regression tests pass; no additional paid image generation performed.

- [x] Forward full prompts and preserve legacy sizes/clothing aliases; regression tests pass.
- [x] Support original clothing/background and separate left/right instructions.
- [x] Validate image/error responses; background removal is one AI call that returns a transparent PNG directly (no separate mask request).
- [x] Align Playground, examples and four-page PDF documentation; visually inspect all PDF pages.
- [x] Test real single-person edits through the Playground, signed download/inline equality and transparent background removal.
- [x] Test both supplied photographs, assembled side-by-side solely as a test input, for left/right outfits; visually compare identities. A naturally shared two-person frame was not supplied.
- [x] Passport photos: studio key lighting, brighten dark/shadowed faces.
- [x] Answer: GPT vs Gemini image quality.
- [x] Add admin Gemini/GPT engine switch; default engine GPT Image 2.5 Sunburst.
- [x] Drop the unsupported `input_fidelity` parameter so the Sunburst edit call succeeds; verify a real edit returns HTTP 200, white background, bright face, same identity.
- [x] Measure real cost per edit on each engine: Gemini 0.272, GPT Sunburst 0.279, GPT Image 2 0.971 credits.
- [x] Check 400/401/403 responses, published preflights, mobile page width, latest successful build and revoke temporary key.
- [ ] Publish updated processing to the live URL (requires owner publishing action; preview changes verified).
- [ ] Verify remove-bg on the GPT engine (single transparent-PNG call) — costs credits, waiting on the owner's decision.
- [x] Run the owner-approved single-image cost comparison at 1024x1024 and medium quality: one successful edit, 0.094912 credits versus 0.278992 previously (65.98% lower), 14.176 seconds; visually inspected white background, suit and bright face, but pose changed. Production now defaults to medium quality; output size remains auto, so this measurement does not guarantee a per-photo cost.
