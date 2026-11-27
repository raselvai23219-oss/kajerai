import { Link, createFileRoute } from "@tanstack/react-router";
import { Crop, Download, Image as ImageIcon, Scissors, Shield, Sparkles, Users, Zap } from "lucide-react";

import { ApiPlayground } from "@/components/ApiPlayground";
import { CodeSnippets } from "@/components/CodeSnippets";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const TITLE = "PhotoForge API — AI passport & studio photo editing REST gateway";
const DESCRIPTION =
  "A fast REST API for passport, stamp, visa and dual photos: background removal, clothing swap, face enhancement and 300 DPI output for your web clients.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Docs,
});

const ENDPOINTS = [
  {
    method: "POST",
    path: "/api/public/v1/passport-photo",
    icon: Crop,
    desc: "Passport, stamp, visa, dual or custom mm sizes with background colour, clothing option and quality.",
    params: [
      ["image", "string", "Base64 / data URL, or multipart file"],
      ["size", "string", "passport | stamp | visa | dual | custom"],
      ["width_mm, height_mm", "number", "Custom dimensions. With custom + prompt and no dimensions, preserve the input frame. Without instructions, missing dimensions retain the legacy passport fallback."],
      ["prompt", "string", "Complete edit instructions (max 32,000 characters), forwarded verbatim. Overrides defaults except identity protection. LEFT PERSON / RIGHT PERSON refer to the viewer's left/right."],
      ["custom_instructions", "string", "Optional additional instructions (max 32,000 characters); instructions is also accepted."],
      ["left_person_instructions, right_person_instructions", "string", "Optional separate instructions for two people in the same image. No second image needed for passport-photo."],
      ["background_color", "string", "Hex colour, e.g. #ffffff; none / keep original / unchanged preserve the existing background."],
      ["clothing_option", "string", "men-suit, men-jacket, men-tshirt, men-panjabi, women-sari, women-hijab, women-kameez; free-text colours/patterns/ties; none / keep original preserve clothing unless prompt requests a change."],
      ["quality", "string", "low | medium | high"],
    ],
  },
  {
    method: "POST",
    path: "/api/public/v1/dual-photo",
    icon: Users,
    desc: "Combines two portraits into a 90x55mm dual/couple sheet with edge bleed protection.",
    params: [
      ["image_1", "string", "First portrait"],
      ["image_2", "string", "Second portrait"],
      ["background_color", "string", "Hex colour"],
    ],
  },
  {
    method: "POST",
    path: "/api/public/v1/remove-bg",
    icon: Scissors,
    desc: "High-precision cutout returning a transparent PNG.",
    params: [["image", "string", "Base64 / data URL, or multipart file"]],
  },
  {
    method: "POST",
    path: "/api/public/v1/enhance-face",
    icon: Sparkles,
    desc: "Upscales and restores facial detail, skin texture and sharpness.",
    params: [
      ["image", "string", "Base64 / data URL, or multipart file"],
      ["quality", "string", "low | medium | high"],
    ],
  },
];

function Section({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border py-16">
      {children}
    </section>
  );
}

function Docs() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2">
            <ImageIcon className="size-5 text-primary" />
            <span className="font-mono text-sm font-semibold tracking-tight">photoforge/api</span>
            <Badge variant="secondary" className="ml-1 font-mono text-[10px]">
              v1
            </Badge>
          </div>
          <nav className="flex items-center gap-1 text-sm">
            <a href="#endpoints" className="hidden rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground sm:block">
              Endpoints
            </a>
            <a href="#playground" className="hidden rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground sm:block">
              Try it out
            </a>
            <a href="#snippets" className="hidden rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground sm:block">
              Snippets
            </a>
            <Button asChild size="sm" variant="secondary">
              <Link to="/admin">Dashboard</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5">
        <div className="py-20">
          <Badge variant="outline" className="mb-5 font-mono text-[11px]">
            REST · JSON · 300 DPI
          </Badge>
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">
            AI photo editing API for passport &amp; studio workflows
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{DESCRIPTION}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <a href="#playground">Try the API</a>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link to="/admin">Get an API key</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="gap-2">
              <a href="/photoforge-api-docs.pdf" download="photoforge-api-docs.pdf" target="_blank" rel="noopener noreferrer">
                <Download className="size-4" />
                Download PDF docs
              </a>
            </Button>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {[
              { icon: Zap, title: "Single call", text: "Upload once, get a signed image URL plus base64 back." },
              { icon: Shield, title: "Locked down", text: "API key auth and a per-key domain whitelist." },
              { icon: Sparkles, title: "Print ready", text: "300 DPI output with exact millimetre sizing." },
            ].map((f) => (
              <div key={f.title} className="rounded-xl border border-border bg-card p-5">
                <f.icon className="size-5 text-primary" />
                <p className="mt-3 font-semibold">{f.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
              </div>
            ))}
          </div>
        </div>

        <Section id="auth">
          <h2 className="text-2xl font-semibold tracking-tight">Authentication</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Every request needs your key in the <code className="font-mono text-primary">x-api-key</code> header. Each key
            carries its own allowed domain list and daily/monthly request limits. Requests from a domain outside the list
            are rejected with <code className="font-mono text-primary">403</code>.
          </p>
          <pre className="mt-5 overflow-auto rounded-xl border border-border bg-card p-5 text-[13px]">
            <code className="font-mono text-muted-foreground">{`x-api-key: pk_1a2b3c4d...
Content-Type: application/json`}</code>
          </pre>
        </Section>

        <Section id="endpoints">
          <h2 className="text-2xl font-semibold tracking-tight">Endpoints</h2>
          <div className="mt-6 space-y-5">
            {ENDPOINTS.map((e) => (
              <div key={e.path} className="rounded-xl border border-border bg-card p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge className="font-mono text-[11px]">{e.method}</Badge>
                  <code className="font-mono text-sm">{e.path}</code>
                  <e.icon className="size-4 text-primary" />
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{e.desc}</p>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-xs uppercase tracking-widest text-muted-foreground">
                        <th className="py-2 pr-4 font-medium">Field</th>
                        <th className="py-2 pr-4 font-medium">Type</th>
                        <th className="py-2 font-medium">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {e.params.map((p) => (
                        <tr key={p[0]} className="border-t border-border align-top">
                          <td className="break-all py-2 pr-4 font-mono text-primary">{p[0]}</td>
                          <td className="py-2 pr-4 font-mono text-muted-foreground">{p[1]}</td>
                          <td className="py-2 text-muted-foreground">{p[2]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>

          <h3 className="mt-10 text-lg font-semibold">Response format</h3>
          <pre className="mt-3 overflow-auto rounded-xl border border-border bg-card p-5 text-[13px]">
            <code className="font-mono text-muted-foreground">{`{
  "status": "success",
  "image_url": "https://.../passport-photo/6f2a....png",
  "image_base64": "data:image/png;base64,iVBORw0...",
  "dimensions": { "width": 600, "height": 600 },
  "dpi": 300,
  "execution_time_ms": 1240
}`}</code>
          </pre>
          <p className="mt-3 text-sm text-muted-foreground">
            Errors retain message and add error; processing errors also include code. HTTP statuses: 400 (bad input),
            401 (invalid key), 402 (workspace credits), 403 (blocked access), 413 (oversized request), 422 (engine declined/no image with explanation),
            429 (limit), 502 (engine/invalid output or missing transparency), 504 (timeout). No image means no success.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Legacy aliases remain accepted: photo, photo_size, sizeType, size strings such as 35x45,
            width/height, w/h, clothing, dress, outfit and bg_color. Image data must be PNG or JPEG,
            at least 32×32 pixels and at most 20 megapixels. Quality is an editing instruction, not a guaranteed pixel size.
            The legacy dpi field is retained for compatibility; exact millimetre sizing and embedded DPI are not enforced.
            Signed image links expire after seven days. AI edits may require visual review; identity and instruction fidelity cannot be guaranteed for every input.
          </p>
        </Section>

        <Section id="playground">
          <h2 className="text-2xl font-semibold tracking-tight">Try it out</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Paste a key, upload a photo, pick your options and inspect the live JSON response and resulting image.
          </p>
          <div className="mt-6">
            <ApiPlayground />
          </div>
        </Section>

        <Section id="snippets">
          <h2 className="text-2xl font-semibold tracking-tight">Integration snippets</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">Copy-paste ready for your frontend or server.</p>
          <div className="mt-6">
            <CodeSnippets />
          </div>
        </Section>
      </main>

      <footer className="border-t border-border py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 text-sm text-muted-foreground">
          <span className="font-mono">photoforge/api · v1</span>
          <Link to="/admin" className="hover:text-foreground">
            Admin dashboard
          </Link>
        </div>
      </footer>
    </div>
  );
}
