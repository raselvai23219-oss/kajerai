import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import {
  createApiKey,
  deleteApiKey,
  getEngine,
  isAdmin,
  setEngine,
  listApiKeys,
  listLogs,
  updateApiKey,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "API dashboard — PhotoForge API" },
      { name: "description", content: "Generate and revoke API keys, set request limits and watch live traffic logs." },
      { property: "og:title", content: "API dashboard — PhotoForge API" },
      { property: "og:description", content: "Manage API keys, limits and live traffic." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate({ to: "/auth" });
      else setReady(true);
    });
  }, [navigate]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-5 animate-spin text-primary" />
      </div>
    );
  }
  return <Dashboard />;
}

function Dashboard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const checkAdmin = useServerFn(isAdmin);
  const keysFn = useServerFn(listApiKeys);
  const logsFn = useServerFn(listLogs);
  const createFn = useServerFn(createApiKey);
  const updateFn = useServerFn(updateApiKey);
  const deleteFn = useServerFn(deleteApiKey);

  const getEngineFn = useServerFn(getEngine);
  const setEngineFn = useServerFn(setEngine);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", domains: "", daily_limit: 500, monthly_limit: 10000 });

  const admin = useQuery({ queryKey: ["is-admin"], queryFn: () => checkAdmin({}) });
  const keys = useQuery({
    queryKey: ["api-keys"],
    queryFn: () => keysFn({}),
    enabled: admin.data?.admin === true,
  });
  const logs = useQuery({
    queryKey: ["api-logs"],
    queryFn: () => logsFn({}),
    enabled: admin.data?.admin === true,
    refetchInterval: 10000,
  });

  const engine = useQuery({
    queryKey: ["image-engine"],
    queryFn: () => getEngineFn({}),
    enabled: admin.data?.admin === true,
  });
  const changeEngine = useMutation({
    mutationFn: (value: "gemini" | "gpt") => setEngineFn({ data: { engine: value } }),
    onSuccess: (res) => {
      qc.setQueryData(["image-engine"], res);
      toast.success(res.engine === "gpt" ? "GPT Image is now active" : "Gemini is now active");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const create = useMutation({
    mutationFn: () => createFn({ data: form }),
    onSuccess: (res) => {
      setNewKey(res.secret);
      setForm({ name: "", domains: "", daily_limit: 500, monthly_limit: 10000 });
      qc.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success("API key created — copy it now, it is shown only once.");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const update = useMutation({
    mutationFn: (input: Parameters<typeof updateApiKey>[0]["data"]) => updateFn({ data: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["api-keys"] }),
    onError: (e) => toast.error((e as Error).message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success("Key deleted");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  if (admin.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-5 animate-spin text-primary" />
      </div>
    );
  }

  if (!admin.data?.admin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center">
        <h1 className="text-xl font-semibold">Admin access only</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          This account cannot manage API keys. Sign in with the owner account.
        </p>
        <Button
          variant="secondary"
          onClick={async () => {
            await supabase.auth.signOut();
            navigate({ to: "/auth" });
          }}
        >
          Sign out
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">API dashboard</h1>
          <p className="text-sm text-muted-foreground">Keys, limits, domains and live traffic.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link to="/">Docs</Link>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/auth" });
            }}
          >
            Sign out
          </Button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div>
          <h2 className="font-semibold">Image AI engine</h2>
          <p className="text-sm text-muted-foreground">All photo edits use the selected engine.</p>
        </div>
        <div className="flex gap-2">
          {(["gemini", "gpt"] as const).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={engine.data?.engine === value ? "default" : "secondary"}
              disabled={engine.isLoading || changeEngine.isPending}
              onClick={() => changeEngine.mutate(value)}
            >
              {changeEngine.isPending && changeEngine.variables === value && <Loader2 className="size-4 animate-spin" />}
              {value === "gemini" ? "Gemini" : "GPT Image"}
            </Button>
          ))}
        </div>
      </div>

      <Tabs defaultValue="keys" className="mt-8">
        <TabsList>
          <TabsTrigger value="keys">API keys</TabsTrigger>
          <TabsTrigger value="traffic">Traffic &amp; errors</TabsTrigger>
        </TabsList>

        <TabsContent value="keys" className="mt-6 space-y-6">
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-semibold">Generate a key</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="name">Label</Label>
                <Input
                  id="name"
                  placeholder="Production site"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="domains">Allowed domains</Label>
                <Input
                  id="domains"
                  placeholder="mysite.com, *.mysite.com"
                  value={form.domains}
                  onChange={(e) => setForm({ ...form, domains: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="daily">Daily limit</Label>
                <Input
                  id="daily"
                  type="number"
                  value={form.daily_limit}
                  onChange={(e) => setForm({ ...form, daily_limit: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="monthly">Monthly limit</Label>
                <Input
                  id="monthly"
                  type="number"
                  value={form.monthly_limit}
                  onChange={(e) => setForm({ ...form, monthly_limit: Number(e.target.value) })}
                />
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Leave domains empty to accept requests from anywhere.
            </p>
            <Button className="mt-4 gap-2" onClick={() => create.mutate()} disabled={create.isPending}>
              {create.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Create key
            </Button>

            {newKey && (
              <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-primary/40 bg-secondary p-4">
                <code className="font-mono text-sm text-primary">{newKey}</code>
                <Button
                  size="sm"
                  variant="secondary"
                  className="gap-1.5"
                  onClick={() => {
                    navigator.clipboard.writeText(newKey);
                    toast.success("Copied");
                  }}
                >
                  <Copy className="size-3.5" /> Copy
                </Button>
                <span className="text-xs text-muted-foreground">Shown once only.</span>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Existing keys</h2>
              <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => keys.refetch()}>
                <RefreshCw className="size-3.5" /> Refresh
              </Button>
            </div>
            <div className="mt-4 space-y-3">
              {(keys.data ?? []).map((k) => (
                <div key={k.id} className="rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-medium">{k.name}</span>
                    <code className="font-mono text-xs text-muted-foreground">{k.key_prefix}…</code>
                    <Badge variant={k.revoked ? "destructive" : "secondary"}>
                      {k.revoked ? "revoked" : "active"}
                    </Badge>
                    <div className="ml-auto flex items-center gap-3">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        Active
                        <Switch
                          checked={!k.revoked}
                          onCheckedChange={(on) => update.mutate({ id: k.id, revoked: !on })}
                        />
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => remove.mutate(k.id)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Domains</Label>
                      <Input
                        defaultValue={k.allowed_domains.join(", ")}
                        onBlur={(e) => update.mutate({ id: k.id, domains: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Daily limit</Label>
                      <Input
                        type="number"
                        defaultValue={k.daily_limit}
                        onBlur={(e) => update.mutate({ id: k.id, daily_limit: Number(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Monthly limit</Label>
                      <Input
                        type="number"
                        defaultValue={k.monthly_limit}
                        onBlur={(e) => update.mutate({ id: k.id, monthly_limit: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                </div>
              ))}
              {keys.data?.length === 0 && <p className="text-sm text-muted-foreground">No keys yet.</p>}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="traffic" className="mt-6">
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Last 100 requests</h2>
              <span className="text-xs text-muted-foreground">auto-refreshes every 10s</span>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Time</th>
                    <th className="py-2 pr-4 font-medium">Endpoint</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Duration</th>
                    <th className="py-2 font-medium">Origin / error</th>
                  </tr>
                </thead>
                <tbody>
                  {(logs.data ?? []).map((l) => (
                    <tr key={l.id} className="border-t border-border">
                      <td className="py-2 pr-4 font-mono text-xs text-muted-foreground">
                        {new Date(l.created_at).toLocaleTimeString()}
                      </td>
                      <td className="py-2 pr-4 font-mono text-xs">{l.endpoint}</td>
                      <td className="py-2 pr-4">
                        <Badge variant={l.status_code === 200 ? "secondary" : "destructive"}>{l.status_code}</Badge>
                      </td>
                      <td className="py-2 pr-4 font-mono text-xs">{l.duration_ms} ms</td>
                      <td className="py-2 text-xs text-muted-foreground">{l.error ?? l.origin ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {logs.data?.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No traffic yet.</p>}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
