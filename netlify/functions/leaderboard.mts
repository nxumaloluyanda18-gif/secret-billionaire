import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

// One blob per player, keyed by a hash of the player's private id.
// Each player only ever writes their own key, so there is no shared counter to race on.
const store = () => getStore({ name: "leaderboard" });
const MAX_LIST = 2000;
const STALE_MS = 90 * 24 * 3600 * 1000;

async function keyFor(id: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sb:" + id));
  return "p/" + [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const cleanText = (s: unknown, max: number) =>
  String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

type Entry = { alias: string; town: string; nw: number; best: number; day: number; age: number; ts: number };

export default async (req: Request) => {
  const url = new URL(req.url);
  const s = store();

  if (req.method === "GET") {
    const id = url.searchParams.get("id") || "";
    const myKey = /^[a-z0-9]{16,48}$/.test(id) ? await keyFor(id) : null;
    const { blobs } = await s.list({ prefix: "p/" });
    const keys = blobs.slice(0, MAX_LIST).map((b) => b.key);
    const rows: (Entry & { key: string })[] = [];
    for (let i = 0; i < keys.length; i += 50) {
      const part = await Promise.all(keys.slice(i, i + 50).map(async (k) => {
        const e = (await s.get(k, { type: "json" })) as Entry | null;
        return e ? { ...e, key: k } : null;
      }));
      for (const r of part) if (r && Date.now() - r.ts < STALE_MS) rows.push(r);
    }
    rows.sort((a, b) => b.nw - a.nw);
    const myIndex = myKey ? rows.findIndex((r) => r.key === myKey) : -1;
    const strip = (r: Entry & { key: string }, i: number) => ({
      rank: i + 1, alias: r.alias, town: r.town, nw: r.nw, day: r.day, age: r.age, me: r.key === myKey,
    });
    return json({
      players: rows.length,
      top: rows.slice(0, 100).map(strip),
      me: myIndex >= 0 ? strip(rows[myIndex], myIndex) : null,
    });
  }

  if (req.method === "POST") {
    let b: any;
    try { b = await req.json(); } catch { return json({ error: "Bad JSON" }, 400); }
    const id = String(b?.id || "");
    if (!/^[a-z0-9]{16,48}$/.test(id)) return json({ error: "Bad id" }, 400);
    const alias = cleanText(b.alias, 28);
    const town = cleanText(b.town, 24);
    const nw = Number(b.nw), day = Math.floor(Number(b.day)), age = Math.floor(Number(b.age));
    if (!alias) return json({ error: "Alias required" }, 400);
    if (!Number.isFinite(nw) || !Number.isFinite(day) || !Number.isFinite(age) || day < 0 || day > 1e6 || age < 18 || age > 200)
      return json({ error: "Bad numbers" }, 400);
    // Generous plausibility ceiling: blocks obvious edits without punishing real players.
    const ceiling = 2e5 * Math.exp(0.02 * Math.min(day, 2000));
    if (nw < -1e12 || nw > ceiling) return json({ error: "Score rejected" }, 422);
    const key = await keyFor(id);
    const prev = (await s.get(key, { type: "json" })) as Entry | null;
    const entry: Entry = { alias, town, nw: Math.round(nw), best: Math.round(Math.max(nw, prev?.best ?? 0)), day, age, ts: Date.now() };
    await s.setJSON(key, entry);
    return json({ ok: true });
  }

  if (req.method === "DELETE") {
    const id = url.searchParams.get("id") || "";
    if (!/^[a-z0-9]{16,48}$/.test(id)) return json({ error: "Bad id" }, 400);
    await s.delete(await keyFor(id));
    return json({ ok: true });
  }

  return json({ error: "Method not allowed" }, 405);
};

export const config: Config = {
  path: "/api/leaderboard",
  method: ["GET", "POST", "DELETE"],
  rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
