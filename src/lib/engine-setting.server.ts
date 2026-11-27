// Image engine choice (Gemini or GPT), stored as a small JSON file in the private photos bucket.
export type ImageEngine = "gemini" | "gpt";
const PATH = "settings/image-engine.json";
let cache: { value: ImageEngine; at: number } | null = null;

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function getImageEngine(): Promise<ImageEngine> {
  if (cache && Date.now() - cache.at < 10_000) return cache.value;
  let value: ImageEngine = "gpt";
  try {
    const { data } = await (await db()).storage.from("photos").download(PATH);
    if (data) {
      const parsed = JSON.parse(await data.text()) as { engine?: string };
      if (parsed.engine === "gemini") value = "gemini";
    }
  } catch {
    value = "gpt";
  }
  cache = { value, at: Date.now() };
  return value;
}

export async function setImageEngine(engine: ImageEngine) {
  const body = new Blob([JSON.stringify({ engine })], { type: "application/json" });
  const { error } = await (await db()).storage.from("photos").upload(PATH, body, { upsert: true, contentType: "application/json" });
  if (error) throw new Error("Could not save engine setting");
  cache = { value: engine, at: Date.now() };
}
