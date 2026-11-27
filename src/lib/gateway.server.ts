/**
 * Core server-side logic for the public Photo API gateway:
 * API key auth, domain whitelist/CORS, rate limits, AI image processing,
 * storage upload and request logging.
 */

import { editImage, generateChatCompletion, GatewayError as EngineError } from "@lovable.dev/ai-gateway";
import { getImageEngine } from "./engine-setting.server";
import { resolveQuality } from "./photo-contract";
import { z } from "zod";
import { GatewayError, imageBytes, readDimensions, requireGeneratedImage } from "./image-response";
export { GatewayError, readDimensions } from "./image-response";
export { SIZES, CLOTHING, QUALITY } from "./photo-contract";

export type KeyRecord = {
  id: string;
  name: string;
  allowed_domains: string[];
  daily_limit: number;
  monthly_limit: number;
  revoked: boolean;
};

export async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function corsHeaders(origin: string | null, allowed?: string[]): Record<string, string> {
  const allowOrigin =
    !allowed || allowed.length === 0 ? "*" : origin && matchesDomain(origin, allowed) ? origin : "null";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-api-key, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function matchesDomain(origin: string, allowed: string[]): boolean {
  let host = origin;
  try {
    host = new URL(origin).host;
  } catch {
    /* origin may already be a bare host */
  }
  return allowed.some((entry) => {
    const clean = entry.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
    if (!clean) return false;
    if (clean === "*") return true;
    if (clean.startsWith("*.")) return host.toLowerCase().endsWith(clean.slice(1));
    return host.toLowerCase() === clean;
  });
}

export function jsonResponse(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function authenticateKey(request: Request): Promise<
  { ok: true; key: KeyRecord; origin: string | null } | { ok: false; status: number; message: string; origin: string | null }
> {
  const origin = request.headers.get("origin") ?? request.headers.get("referer");
  const provided = request.headers.get("x-api-key");
  if (!provided) return { ok: false, status: 401, message: "Missing x-api-key header", origin };

  const db = await admin();
  const hash = await sha256Hex(provided.trim());
  const { data } = await db
    .from("api_keys")
    .select("id, name, allowed_domains, daily_limit, monthly_limit, revoked")
    .eq("key_hash", hash)
    .maybeSingle();

  if (!data) return { ok: false, status: 401, message: "Invalid API key", origin };
  const key = data as KeyRecord;
  if (key.revoked) return { ok: false, status: 403, message: "This API key has been revoked", origin };

  if (key.allowed_domains.length > 0) {
    if (!origin || !matchesDomain(origin, key.allowed_domains)) {
      return { ok: false, status: 403, message: "Origin not allowed for this API key", origin };
    }
  }

  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const [{ count: dayCount }, { count: monthCount }] = await Promise.all([
    db.from("api_logs").select("id", { count: "exact", head: true }).eq("api_key_id", key.id).gte("created_at", dayStart),
    db.from("api_logs").select("id", { count: "exact", head: true }).eq("api_key_id", key.id).gte("created_at", monthStart),
  ]);

  if ((dayCount ?? 0) >= key.daily_limit)
    return { ok: false, status: 429, message: "Daily request limit reached for this API key", origin };
  if ((monthCount ?? 0) >= key.monthly_limit)
    return { ok: false, status: 429, message: "Monthly request limit reached for this API key", origin };

  return { ok: true, key, origin };
}

export async function logRequest(entry: {
  api_key_id: string | null;
  endpoint: string;
  status_code: number;
  duration_ms: number;
  origin: string | null;
  error?: string | null;
}) {
  try {
    const db = await admin();
    await db.from("api_logs").insert(entry);
  } catch (e) {
    console.error("log failed", e);
  }
}

/** Accepts a data URL or bare base64 and returns a normalised data URL. */
export function toDataUrl(input: string): string {
  const trimmed = input.trim();
  if (trimmed.startsWith("data:")) return trimmed;
  if (trimmed.startsWith("http")) return trimmed;
  return `data:image/png;base64,${trimmed}`;
}

export async function fileToDataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return `data:${file.type || "image/png"};base64,${btoa(binary)}`;
}

/** Reads a request body as JSON or multipart form data. */
export async function readPayload(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get("content-length")) > 30_000_000) {
    throw new GatewayError(413, "Image request exceeds 30 MB", "payload_too_large");
  }
  const type = request.headers.get("content-type") ?? "";
  let payload: unknown;
  try {
   if (type.includes("multipart/form-data")) {
    const form = await request.formData();
    const out: Record<string, unknown> = {};
    for (const [k, v] of form.entries()) {
      out[k] = v instanceof File ? await fileToDataUrl(v) : v;
    }
    payload = out;
   } else {
    payload = await request.json();
   }
  } catch {
    throw new GatewayError(400, "Request body must be valid JSON or multipart form data", "invalid_body");
  }
  const instruction = z.string().max(32_000);
  const parsed = z.object({
    prompt: instruction.optional(), custom_instructions: instruction.optional(), instructions: instruction.optional(),
    left_person_instructions: instruction.optional(), right_person_instructions: instruction.optional(),
  }).passthrough().safeParse(payload);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new GatewayError(400, `Invalid request: ${issue?.path.join(".") || "body"}: ${issue?.message || "expected an object"}`, "invalid_body");
  }
  return parsed.data;
}

type ImageOptions = { transparent?: boolean; quality?: unknown };

async function runGptImage(prompt: string, images: string[], opts: ImageOptions = {}): Promise<string> {
  const blobs = images.map((url) => {
    const { bytes, mime } = imageBytes(url);
    return new Blob([new Uint8Array(bytes)], { type: mime });
  });
  const res = await editImage({
    model: "openai/gpt-image-2.5-sunburst", prompt, image: blobs, size: "auto", quality: resolveQuality(opts.quality),
    ...(opts.transparent ? { background: "transparent" as const, output_format: "png" as const } : {}),
  });
  const first = res.data?.[0];
  if (first?.b64_json) return requireGeneratedImage({ images: [{ image_url: { url: `data:image/png;base64,${first.b64_json}` } }] });
  if (first?.url) {
    const r = await fetch(first.url);
    if (!r.ok) throw new GatewayError(502, "GPT image could not be downloaded");
    const buf = new Uint8Array(await r.arrayBuffer());
    let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return requireGeneratedImage({ images: [{ image_url: { url: `data:${r.headers.get("content-type") || "image/png"};base64,${btoa(bin)}` } }] });
  }
  throw new GatewayError(502, "GPT image engine returned no image", "no_image");
}

export async function runImageModel(prompt: string, images: string[], opts: ImageOptions = {}): Promise<string> {
  try {
    if (opts.transparent || (await getImageEngine()) === "gpt") return await runGptImage(prompt, images, opts);
    const json = await generateChatCompletion({
      model: "google/gemini-3.1-flash-image",
      modalities: ["image", "text"],
      messages: [{ role: "user", content: [
        { type: "text", text: prompt },
        ...images.map((url) => ({ type: "image_url" as const, image_url: { url } })),
      ] }],
    });
    return requireGeneratedImage(json.choices[0]?.message);
  } catch (e) {
    if (e instanceof EngineError) {
      console.error("Image engine failed", e.code, e.httpStatus, e.ids);
      const errors: Record<string, [number, string]> = {
        payment_required: [402, "Image processing credits exhausted in the project's workspace"],
        rate_limited: [429, "Image engine is rate limited; retry later"],
        permission_denied: [403, "Image engine access is blocked by workspace permissions"],
        request_rejected: [400, "Image engine rejected the image or editing instructions"],
        configuration_error: [500, "Image engine is not configured"],
        authentication_error: [502, "Image engine authentication failed"],
        timeout: [504, "Image engine timed out; completion and billing are not confirmed"],
      };
      const [status, message] = errors[e.code] ?? [502, "Image engine request failed; no edited image is available"];
      throw new GatewayError(status, message, e.code);
    }
    throw e;
  }
}

export async function storeImage(dataUrl: string, endpoint: string) {
  const { bytes, mime } = imageBytes(dataUrl);
  const ext = mime.includes("jpeg") ? "jpg" : "png";
  const path = `${endpoint}/${crypto.randomUUID()}.${ext}`;
  const db = await admin();
  const { error } = await db.storage.from("photos").upload(path, bytes, { contentType: mime, upsert: false });
  if (error) throw new GatewayError(500, "Could not store the processed image");
  const { data } = await db.storage.from("photos").createSignedUrl(path, 60 * 60 * 24 * 7);
  return { url: data?.signedUrl ?? "", dimensions: readDimensions(bytes) };
}

/** Wraps a handler with auth, CORS, timing and logging. */
export function createEndpoint(
  endpoint: string,
  run: (payload: Record<string, unknown>) => Promise<{ dataUrl: string }>,
) {
  return async ({ request }: { request: Request }) => {
    const started = Date.now();
    const auth = await authenticateKey(request);

    if (!auth.ok) {
      const headers = corsHeaders(auth.origin);
      await logRequest({
        api_key_id: null,
        endpoint,
        status_code: auth.status,
        duration_ms: Date.now() - started,
        origin: auth.origin,
        error: auth.message,
      });
      return jsonResponse({ status: "error", message: auth.message, error: auth.message }, auth.status, headers);
    }

    const headers = corsHeaders(auth.origin, auth.key.allowed_domains);
    try {
      const payload = await readPayload(request);
      const { dataUrl } = await run(payload);
      const stored = await storeImage(dataUrl, endpoint);
      const duration = Date.now() - started;
      await logRequest({
        api_key_id: auth.key.id,
        endpoint,
        status_code: 200,
        duration_ms: duration,
        origin: auth.origin,
      });
      return jsonResponse(
        {
          status: "success",
          image_url: stored.url,
          image_base64: dataUrl,
          dimensions: stored.dimensions,
          dpi: 300,
          execution_time_ms: duration,
        },
        200,
        headers,
      );
    } catch (error) {
      const status = error instanceof GatewayError ? error.status : 500;
      const message = error instanceof Error ? error.message : "Unexpected error";
      console.error(endpoint, error);
      await logRequest({
        api_key_id: auth.key.id,
        endpoint,
        status_code: status,
        duration_ms: Date.now() - started,
        origin: auth.origin,
        error: message,
      });
      return jsonResponse({ status: "error", message, error: message, code: error instanceof GatewayError ? error.code : "internal_error" }, status, headers);
    }
  };
}

export function requireImage(payload: Record<string, unknown>, field = "image"): string {
  const value = payload[field];
  if (typeof value !== "string" || value.length < 20) {
    throw new GatewayError(400, `Field "${field}" is required (base64 or multipart file)`);
  }
  const url = toDataUrl(value);
  if (url.startsWith("data:")) {
    try {
      const { bytes } = imageBytes(url);
      const { width, height } = readDimensions(bytes);
      if (width < 32 || height < 32 || width * height > 20_000_000) {
        throw new Error("Image must be at least 32x32 pixels and at most 20 megapixels");
      }
    } catch (e) {
      throw new GatewayError(400, `Invalid ${field}: ${e instanceof Error ? e.message : "unreadable image"}`, "invalid_image");
    }
  }
  return url;
}
