# Kajer AI editing compatibility
- [x] Forward full prompts and preserve legacy sizes/clothing aliases; 24 regression tests pass.
- [x] Support original clothing/background and separate left/right instructions.
- [x] Validate image/error responses; replace opaque remove-bg output with a generated matte applied to original RGB.
- [x] Align Playground, examples and four-page PDF documentation; visually inspect all PDF pages.
- [x] Test real single-person edits through the Playground, signed download/inline equality and transparent background removal.
- [x] Test both supplied photographs, assembled side-by-side solely as a test input, for left/right outfits; visually compare identities. A naturally shared two-person frame was not supplied.
- [x] Report Gemini provider, measured ~0.272 credit cost and connected Pro workspace billing.
- [x] Check 400/401/403 responses, published preflights, mobile page width, latest successful build and revoke temporary key.
- [ ] Publish updated processing to the live URL (requires owner publishing action; preview changes verified).