import { Loader2, Play } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ENDPOINTS = [
  { value: "passport-photo", label: "POST /passport-photo" },
  { value: "dual-photo", label: "POST /dual-photo" },
  { value: "remove-bg", label: "POST /remove-bg" },
  { value: "enhance-face", label: "POST /enhance-face" },
];

const SIZES = ["passport", "stamp", "visa", "dual", "custom"];
const CLOTHING = [
  { value: "none", label: "Keep original" },
  { value: "men-suit", label: "Men — suit" },
  { value: "men-jacket", label: "Men — jacket" },
  { value: "men-tshirt", label: "Men — t-shirt" },
  { value: "men-panjabi", label: "Men — panjabi" },
  { value: "women-sari", label: "Women — sari" },
  { value: "women-hijab", label: "Women — hijab" },
  { value: "women-kameez", label: "Women — kameez" },
];

function readFile(file: File) {
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

export function ApiPlayground() {
  const [apiKey, setApiKey] = useState("");
  const [endpoint, setEndpoint] = useState("passport-photo");
  const [size, setSize] = useState("passport");
  const [widthMm, setWidthMm] = useState("35");
  const [heightMm, setHeightMm] = useState("45");
  const [background, setBackground] = useState("#ffffff");
  const [clothing, setClothing] = useState("none");
  const [quality, setQuality] = useState("high");
  const [prompt, setPrompt] = useState("");
  const [keepBackground, setKeepBackground] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [image2, setImage2] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<string>("");
  const [resultImage, setResultImage] = useState<string | null>(null);

  const needsTwo = endpoint === "dual-photo";

  async function send() {
    if (!apiKey.trim()) {
      setResponse('{\n  "status": "error",\n  "message": "Add an API key first"\n}');
      return;
    }
    if (!image || (needsTwo && !image2)) {
      setResponse('{\n  "status": "error",\n  "message": "Upload the required photo(s)"\n}');
      return;
    }
    setLoading(true);
    setResultImage(null);
    setResponse("");

    const body: Record<string, unknown> = needsTwo
      ? { image_1: image, image_2: image2, background_color: background }
      : { image, quality };

    if (endpoint === "passport-photo") {
      body["size"] = size;
      body["background_color"] = keepBackground ? "keep original" : background;
      body["clothing_option"] = clothing;
      if (prompt.trim()) body["prompt"] = prompt;
      if (size === "custom") {
        body["width_mm"] = Number(widthMm);
        body["height_mm"] = Number(heightMm);
      }
    }

    try {
      const res = await fetch(`/api/public/v1/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": apiKey.trim() },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") setResultImage(json.image_base64 || json.image_url || null);
      const preview = { ...json };
      if (preview.image_base64) preview.image_base64 = `${String(preview.image_base64).slice(0, 48)}...`;
      setResponse(JSON.stringify(preview, null, 2));
    } catch (e) {
      setResponse(JSON.stringify({ status: "error", message: (e as Error).message }, null, 2));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5 rounded-xl border border-border bg-card p-6">
        <div className="space-y-2">
          <Label htmlFor="key">API key</Label>
          <Input
            id="key"
            placeholder="pk_..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="font-mono"
          />
        </div>

        <div className="space-y-2">
          <Label>Endpoint</Label>
          <Select value={endpoint} onValueChange={setEndpoint}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENDPOINTS.map((e) => (
                <SelectItem key={e.value} value={e.value} className="font-mono">
                  {e.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="photo">{needsTwo ? "Photo 1" : "Photo"}</Label>
            <Input
              id="photo"
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setImage(await readFile(f));
              }}
            />
          </div>
          {needsTwo && (
            <div className="space-y-2">
              <Label htmlFor="photo2">Photo 2</Label>
              <Input
                id="photo2"
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setImage2(await readFile(f));
                }}
              />
            </div>
          )}
        </div>

        {endpoint === "passport-photo" && (
          <>
            <div className="space-y-2">
              <Label htmlFor="prompt">Custom instructions</Label>
              <Textarea id="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Size</Label>
                <Select value={size} onValueChange={setSize}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SIZES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Clothing</Label>
                <Select value={clothing} onValueChange={setClothing}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CLOTHING.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {size === "custom" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="w">Width (mm)</Label>
                  <Input id="w" value={widthMm} onChange={(e) => setWidthMm(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="h">Height (mm)</Label>
                  <Input id="h" value={heightMm} onChange={(e) => setHeightMm(e.target.value)} />
                </div>
              </div>
            )}
          </>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {endpoint !== "remove-bg" && endpoint !== "enhance-face" && (
            <div className="space-y-2">
              <Label htmlFor="bg">Background</Label>
              <Input id="bg" type="color" disabled={keepBackground} value={background} onChange={(e) => setBackground(e.target.value)} />
              {endpoint === "passport-photo" && (
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input type="checkbox" checked={keepBackground} onChange={(e) => setKeepBackground(e.target.checked)} />
                  Keep original background
                </label>
              )}
            </div>
          )}
          {!needsTwo && (
            <div className="space-y-2">
              <Label>Quality</Label>
              <Select value={quality} onValueChange={setQuality}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["low", "medium", "high"].map((q) => (
                    <SelectItem key={q} value={q}>
                      {q}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <Button onClick={send} disabled={loading} className="w-full gap-2">
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          {loading ? "Processing…" : "Send request"}
        </Button>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="mb-3 text-xs uppercase tracking-widest text-muted-foreground">Response</p>
          <pre className="max-h-64 overflow-auto text-[13px]">
            <code className="font-mono text-primary">{response || "// run a request to see the JSON response"}</code>
          </pre>
        </div>
        <div className="flex min-h-64 items-center justify-center rounded-xl border border-border bg-card p-5">
          {resultImage ? (
            <img src={resultImage} alt="Processed result" className="max-h-80 rounded-lg" />
          ) : (
            <p className="text-sm text-muted-foreground">Processed image preview appears here</p>
          )}
        </div>
      </div>
    </div>
  );
}
