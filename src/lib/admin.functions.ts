import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: ReturnType<typeof Object>; userId: string } & Record<string, any>) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Admin access required");
}

function randomKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return "pk_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(value: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const isAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { admin: Boolean(data) };
  });

export const listApiKeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const { data, error } = await context.supabase
      .from("api_keys")
      .select("id, name, key_prefix, allowed_domains, daily_limit, monthly_limit, revoked, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { name: string; domains: string; daily_limit: number; monthly_limit: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const secret = randomKey();
    const hash = await sha256Hex(secret);
    const domains = data.domains
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);

    const { error } = await context.supabase.from("api_keys").insert({
      name: data.name || "Untitled key",
      key_prefix: secret.slice(0, 10),
      key_hash: hash,
      allowed_domains: domains,
      daily_limit: Math.max(1, data.daily_limit || 500),
      monthly_limit: Math.max(1, data.monthly_limit || 10000),
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);
    return { secret };
  });

export const updateApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id: string;
      revoked?: boolean;
      daily_limit?: number;
      monthly_limit?: number;
      domains?: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const patch: {
      revoked?: boolean;
      daily_limit?: number;
      monthly_limit?: number;
      allowed_domains?: string[];
    } = {};
    if (typeof data.revoked === "boolean") patch.revoked = data.revoked;
    if (typeof data.daily_limit === "number") patch.daily_limit = data.daily_limit;
    if (typeof data.monthly_limit === "number") patch.monthly_limit = data.monthly_limit;
    if (typeof data.domains === "string")
      patch.allowed_domains = data.domains
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);

    const { error } = await context.supabase.from("api_keys").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { error } = await context.supabase.from("api_keys").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const { data, error } = await context.supabase
      .from("api_logs")
      .select("id, api_key_id, endpoint, status_code, duration_ms, origin, error, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getEngine = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const { getImageEngine } = await import("./engine-setting.server");
    return { engine: await getImageEngine() };
  });

export const setEngine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { engine: "gemini" | "gpt" }) => {
    if (input?.engine !== "gemini" && input?.engine !== "gpt") throw new Error("Invalid engine");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { setImageEngine } = await import("./engine-setting.server");
    await setImageEngine(data.engine);
    return { engine: data.engine };
  });
