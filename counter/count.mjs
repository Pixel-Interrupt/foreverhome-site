// The counting itself (worker.mjs says what it is for, and what it keeps).
// The part of an address that stays with one home: all of an IPv4 one, the first half of an IPv6 one.
export function home(address) {
  if (!address.includes(":")) return address;
  const [head, tail] = address.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const all = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return all.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function markOf(key, what) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(what)));
}

// The version the release's address leads to now ("1.3.2"), asked at most every ten minutes, or "unknown".
let known = null;
export async function latest(address, ask = fetch, now = Date.now()) {
  if (known && now - known.at < 600e3) return known.version;
  try {
    const said = await ask(address, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(5000) });
    const v = /\/releases\/tag\/v?(\d+(?:\.\d+){1,3})$/.exec(said.headers.get("Location") ?? "")?.[1];
    if (v) known = { version: v, at: now };
  } catch { /* (the last one known, below) */ }
  return known?.version ?? "unknown";
}

// Last month's marks and key deleted.
export async function forget(db, now) {
  const month = now.toISOString().slice(0, 7);
  const old = await db.prepare("SELECT 1 AS yes FROM secret WHERE month < ?").bind(month).first();
  if (old) await db.batch([db.prepare("DELETE FROM marks"), db.prepare("DELETE FROM secret WHERE month < ?").bind(month)]);
}

// One address counts once a month in all (version "all"), and once a month for each version it downloads.
export async function count(db, address, version, now) {
  const day = now.toISOString().slice(0, 10), month = day.slice(0, 7);
  await forget(db, now);
  await db.prepare("INSERT OR IGNORE INTO secret (month, key) VALUES (?, ?)").bind(month, hex(crypto.getRandomValues(new Uint8Array(32)))).run();
  const { key } = await db.prepare("SELECT key FROM secret WHERE month = ?").bind(month).first();
  for (const v of ["all", version]) {
    const added = await db.prepare("INSERT OR IGNORE INTO marks (mark) VALUES (?)").bind(await markOf(key, v + " " + home(address))).run();
    if (added.meta.changes > 0)
      await db.prepare("INSERT INTO days (day, version, addresses) VALUES (?, ?, 1) ON CONFLICT (day, version) DO UPDATE SET addresses = addresses + 1").bind(day, v).run();
  }
}
