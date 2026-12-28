"use client";

import { useCallback, useEffect, useState } from "react";

type Connection = {
  store_id: string;
  enabled: boolean;
  mode: "test" | "live";
  key_hint: string | null;
  verified_at: string | null;
  store: { id: string; name: string; slug: string } | null;
};

async function api<T>(init?: RequestInit): Promise<T> {
  const res = await fetch("/api/admin/payments", { cache: "no-store", ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data as T;
}

/** NodeBN admin: connect a store's Pocket Pay account and switch online payment on/off. */
export function AdminPayments() {
  const [list, setList] = useState<Connection[] | null>(null);
  const [slug, setSlug] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [salt, setSalt] = useState("");
  const [mode, setMode] = useState<"test" | "live">("test");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      setList((await api<{ connections: Connection[] }>()).connections);
    } catch (e) {
      setMsg({ text: (e as Error).message });
    }
  }, []);
  useEffect(() => void load(), [load]);

  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeSlug: slug, apiKey, salt, mode }) });
      setApiKey("");
      setSalt("");
      setMsg({ text: "Connected and checked with Pocket. It's switched off: turn it on below when you're ready.", ok: true });
      await load();
    } catch (err) {
      setMsg({ text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };
  const patch = async (storeId: string, body: Record<string, unknown>) => {
    setMsg(null);
    try {
      const r = await api<{ message?: string }>({ method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId, ...body }) });
      if (r.message) setMsg({ text: r.message, ok: true });
      await load();
    } catch (err) {
      setMsg({ text: (err as Error).message });
    }
  };
  const disconnect = async (c: Connection) => {
    if (!window.confirm(`Disconnect Pocket Pay from ${c.store?.name ?? "this store"}? The saved keys are deleted.`)) return;
    await api({ method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId: c.store_id }) }).catch((e) => setMsg({ text: e.message }));
    await load();
  };

  return (
    <section className="mt-8 rounded-2xl border bg-background p-4 sm:p-5" aria-labelledby="payments-title">
      <h2 id="payments-title" className="text-lg font-bold">Online payments (Pocket Pay)</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Connect a store&apos;s own Pocket Pay account. Keys are encrypted and never shown again. Online payment stays off until you switch it on, and only that store shows it.
      </p>

      <ul className="mt-4 space-y-2">
        {list === null ? (
          <li className="text-sm text-muted-foreground">Loading…</li>
        ) : list.length === 0 ? (
          <li className="text-sm text-muted-foreground">No stores connected.</li>
        ) : (
          list.map((c) => (
            <li key={c.store_id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3" data-payment-store={c.store?.slug}>
              <span className="min-w-0 flex-1">
                <b className="block">{c.store?.name ?? c.store_id}</b>
                <span className="text-xs text-muted-foreground">
                  {c.mode === "test" ? "TEST server" : "LIVE"} · key …{c.key_hint} · {c.enabled ? "On" : "Off"}
                </span>
              </span>
              <button type="button" onClick={() => void patch(c.store_id, { test: true })} className="h-9 rounded-lg border px-3 text-sm font-semibold">Test connection</button>
              <button
                type="button"
                role="switch"
                aria-checked={c.enabled}
                aria-label={`Online payment for ${c.store?.name}`}
                onClick={() => void patch(c.store_id, { enabled: !c.enabled })}
                className={`h-9 rounded-lg px-3 text-sm font-semibold ${c.enabled ? "bg-emerald-600 text-white" : "border"}`}
              >
                {c.enabled ? "On" : "Off"}
              </button>
              <button type="button" onClick={() => void disconnect(c)} className="h-9 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-600">Disconnect</button>
            </li>
          ))
        )}
      </ul>

      <form onSubmit={connect} className="mt-4 grid gap-2 sm:grid-cols-2" autoComplete="off">
        <input aria-label="Store link" className="h-11 rounded-xl border px-3 text-base" placeholder="Store link, e.g. cherrytopup" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <select aria-label="Pocket server" className="h-11 rounded-xl border px-3 text-base" value={mode} onChange={(e) => setMode(e.target.value as "test" | "live")}>
          <option value="test">Test server (no real money)</option>
          <option value="live">Live (real payments)</option>
        </select>
        <input aria-label="API key" type="password" className="h-11 rounded-xl border px-3 text-base" placeholder="Pocket API key" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
        <input aria-label="Salt" type="password" className="h-11 rounded-xl border px-3 text-base" placeholder="Pocket salt" value={salt} onChange={(e) => setSalt(e.target.value)} />
        <button type="submit" disabled={busy} className="h-11 rounded-xl bg-zinc-900 px-4 font-semibold text-white disabled:opacity-50 sm:col-span-2">
          {busy ? "Checking with Pocket…" : "Connect"}
        </button>
      </form>
      {msg ? <p role={msg.ok ? "status" : "alert"} className={`mt-2 text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p> : null}
    </section>
  );
}
