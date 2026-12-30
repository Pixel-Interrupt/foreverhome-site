// node --test counter/counter.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { webcrypto } from "node:crypto";
globalThis.crypto ??= webcrypto;
const { count, forget, home, latest } = await import("./count.mjs");
const all = await import("./worker.mjs");
const worker = all.default;
globalThis.fetch = async () => new Response(null, { status: 302, headers: { Location: "https://github.com/Pixel-Interrupt/foreverhome/releases/tag/v1.3.2" } });   // (no test asks the real one)
const APK = "https://github.com/Pixel-Interrupt/foreverhome/releases/latest/download/foreverhome.apk";

// A real SQLite file, spoken to through Python's own as the host's database is.
const PYTHON = `import json, sqlite3, sys
db = sqlite3.connect(sys.argv[1])
if sys.argv[2] == "script": db.executescript(sys.argv[3]); sys.exit()
c = db.execute(sys.argv[2], json.loads(sys.argv[3])); names = [d[0] for d in c.description or []]
rows = [dict(zip(names, r)) for r in c.fetchall()]; db.commit()
print(json.dumps({"rows": rows, "changes": db.total_changes}))`;
function store() {
  const file = join(mkdtempSync(join(tmpdir(), "counter-")), "db");
  const say = (...a) => { const r = spawnSync("python3", ["-c", PYTHON, file, ...a], { encoding: "utf8" }); if (r.status) throw new Error(r.stderr); return r.stdout ? JSON.parse(r.stdout) : null; };
  say("script", readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const prepare = (sql) => {
    let given = [];
    return {
      bind(...v) { given = v; return this; },
      async first() { return say(sql, JSON.stringify(given)).rows[0] ?? null; },
      async run() { return { meta: { changes: say(sql, JSON.stringify(given)).changes } }; },
    };
  };
  return { prepare, batch: async (all) => { for (const s of all) await s.run(); }, all: (sql) => say(sql, "[]").rows };
}
const ask = async (db, headers = {}, method = "GET", path = "/?apk") => {
  const waits = [];
  const said = await worker.fetch(new Request("https://get.example" + path, { method, headers: { "CF-Connecting-IP": "192.0.2.7", "User-Agent": "Mozilla/5.0 (Android)", "Sec-Fetch-Mode": "navigate", ...headers } }), { DB: db }, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  return said;
};

test("everyone is passed straight on to the release, with no cookie", async () => {
  const said = await ask(store());
  assert.equal(said.status, 302);
  assert.equal(said.headers.get("Location"), APK);
  assert.equal(said.headers.get("Set-Cookie"), null);
});
test("the same address is counted once a month, however often it downloads", async () => {
  const db = store();
  await ask(db); await ask(db); await ask(db, { "CF-Connecting-IP": "192.0.2.8" });
  const [day] = db.all("SELECT addresses FROM days WHERE version = 'all'");
  assert.deepEqual(day, { addresses: 2 });
});
test("the address is written nowhere", async () => {
  const db = store();
  await ask(db);
  for (const t of ["secret", "marks", "days"]) assert.ok(!JSON.stringify(db.all("SELECT * FROM " + t)).includes("192.0.2"));
});
test("a new month deletes the marks and the key, and keeps the days", async () => {
  const db = store();
  await count(db, "192.0.2.7", "1.5", new Date("2027-01-31T10:00:00Z"));
  const [was] = db.all("SELECT key FROM secret");
  await forget(db, new Date("2027-02-01T00:05:00Z"));
  assert.equal(db.all("SELECT * FROM marks").length + db.all("SELECT * FROM secret").length, 0);
  await count(db, "192.0.2.7", "1.5", new Date("2027-02-02T10:00:00Z"));
  assert.notEqual(db.all("SELECT key FROM secret")[0].key, was.key);
  assert.deepEqual(db.all("SELECT addresses FROM days WHERE version = 'all'").map((d) => d.addresses), [1, 1]);
});
test("robots, and a look without downloading, aren't counted", async () => {
  const db = store();
  await ask(db, { "User-Agent": "Googlebot/2.1" }); await ask(db, { "User-Agent": "WhatsApp/2.24" }); await ask(db, {}, "HEAD");
  await ask(db, {}, "GET", "/"); await ask(db, { "Sec-Fetch-Mode": "" });   // (a robot at the bare address, and one that says nothing of how it asks)
  assert.equal(db.all("SELECT * FROM days").length, 0);
});
test("a counter that fails never stops a download", async () => {
  const quiet = console.error; console.error = () => {};
  assert.equal((await ask({ prepare() { throw new Error("down"); } })).status, 302);
  console.error = quiet;
});
test("one home on IPv6 is one, whichever of its addresses is used", () => {
  assert.equal(home("2001:db8:1:2:aaaa::1"), home("2001:0db8:0001:0002:bbbb:0:0:9"));
  assert.notEqual(home("2001:db8:1:2::1"), home("2001:db8:1:3::1"));
  assert.equal(home("192.0.2.7"), "192.0.2.7");
});
test("nothing else is here", async () => {
  assert.equal((await ask(store(), {}, "GET", "/admin")).status, 404);
  assert.equal((await ask(store(), {}, "POST")).status, 405);
});
test("the worker hands its host nothing but itself (it won't start otherwise)", () => assert.deepEqual(Object.keys(all), ["default"]));
test("an address counts once in all, and once for each version it downloads", async () => {
  const db = store();
  for (const [who, v] of [["192.0.2.7", "1.3.2"], ["192.0.2.7", "1.5"], ["192.0.2.7", "1.5"], ["192.0.2.8", "1.5"]])
    await count(db, who, v, new Date("2027-01-10T10:00:00Z"));
  assert.deepEqual(db.all("SELECT version, addresses FROM days ORDER BY version"), [{ version: "1.3.2", addresses: 1 }, { version: "1.5", addresses: 2 }, { version: "all", addresses: 2 }]);
});
test("the version is the release's own, kept ten minutes, and the last known one when GitHub doesn't answer", async () => {
  const to = (l) => async () => new Response(null, { status: 302, headers: { Location: l } });
  const far = Date.now() + 1e9;
  assert.equal(await latest("x", to("https://github.com/a/b/releases/tag/v1.5"), far), "1.5");
  assert.equal(await latest("x", to("https://github.com/a/b/releases/tag/v1.6"), far + 599e3), "1.5");
  assert.equal(await latest("x", to("https://github.com/a/b/releases/tag/v1.6"), far + 601e3), "1.6");
  assert.equal(await latest("x", async () => { throw new Error("down"); }, far + 9e6), "1.6");
});
