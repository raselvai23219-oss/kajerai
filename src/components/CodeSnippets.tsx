import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const react = `// usePhotoEditor.ts
import { useState } from "react";

const API_BASE = "https://your-gateway.lovable.app/api/public/v1";
const API_KEY = import.meta.env.VITE_PHOTO_API_KEY;

export function usePhotoEditor() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);

  async function run(endpoint: string, body: Record<string, unknown>) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(\`\${API_BASE}/\${endpoint}\`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": API_KEY },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || json.status !== "success") throw new Error(json.error || json.message);
      setResult(json);
      return json;
    } catch (e: any) {
      setError(e.message);
      throw e;
    } finally {
      setLoading(false);
    }
  }

  const toBase64 = (file: File) =>
    new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });

  return {
    loading,
    error,
    result,
    toBase64,
    passportPhoto: (opts: any) => run("passport-photo", opts),
    dualPhoto: (opts: any) => run("dual-photo", opts),
    removeBackground: (image: string) => run("remove-bg", { image }),
    enhanceFace: (image: string) => run("enhance-face", { image }),
  };
}

// Usage inside a component
// const { passportPhoto, toBase64, loading, result } = usePhotoEditor();
// const image = await toBase64(file);
// await passportPhoto({ image, size: "passport", background_color: "#ffffff",
//   clothing_option: "men-suit", quality: "high" });
// Same image containing two people, unchanged framing:
// await passportPhoto({ image, size: "custom", quality: "high",
//   background_color: "keep original", clothing_option: "none",
//   prompt: "LEFT PERSON: green checked suit and red tie. RIGHT PERSON: navy jacket and blue tie. Keep both identities and the original background unchanged." });`;

const node = `// app/api/passport/route.ts  (Next.js route handler / Node 18+)
export async function POST(req: Request) {
  const { image, prompt } = await req.json();

  const res = await fetch(
    "https://your-gateway.lovable.app/api/public/v1/passport-photo",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.PHOTO_API_KEY!,
      },
      body: JSON.stringify({
        image,                       // data URL or raw base64
        size: "custom",              // with prompt + no dimensions: keep input frame
        prompt,                      // full instructions, forwarded verbatim
        background_color: "keep original",
        clothing_option: "none",
        quality: "high",
      }),
    },
  );

  const data = await res.json();
  return Response.json(data, { status: res.status });
}`;

const curl = `curl -X POST https://your-gateway.lovable.app/api/public/v1/passport-photo \\
  -H "x-api-key: pk_your_key_here" \\
  -H "Origin: https://kajerdokan.com" \\
  -H "Content-Type: application/json" \\
  -d '{
    "image": "data:image/jpeg;base64,/9j/4AAQSkZ...",
    "size": "custom",
    "prompt": "Green checked suit, white shirt and red tie. Preserve identity and the original background.",
    "background_color": "keep original",
    "clothing_option": "men-suit",
    "quality": "high"
  }'

# multipart upload
curl -X POST https://your-gateway.lovable.app/api/public/v1/remove-bg \\
  -H "x-api-key: pk_your_key_here" \\
  -F "image=@portrait.jpg"`;

function Block({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <Button
        size="sm"
        variant="secondary"
        className="absolute right-3 top-3 h-8 gap-1.5"
        onClick={() => {
          navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? "Copied" : "Copy"}
      </Button>
      <pre className="max-h-[520px] overflow-auto rounded-xl border border-border bg-card p-5 text-[13px] leading-relaxed">
        <code className="font-mono text-muted-foreground">{code}</code>
      </pre>
    </div>
  );
}

export function CodeSnippets() {
  return (
    <Tabs defaultValue="react">
      <TabsList>
        <TabsTrigger value="react">React.js</TabsTrigger>
        <TabsTrigger value="node">Next.js / Node</TabsTrigger>
        <TabsTrigger value="curl">cURL</TabsTrigger>
      </TabsList>
      <TabsContent value="react" className="mt-4">
        <Block code={react} />
      </TabsContent>
      <TabsContent value="node" className="mt-4">
        <Block code={node} />
      </TabsContent>
      <TabsContent value="curl" className="mt-4">
        <Block code={curl} />
      </TabsContent>
    </Tabs>
  );
}
