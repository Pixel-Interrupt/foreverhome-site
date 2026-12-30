// Counts downloads of the game, and passes everyone straight on to the latest release on GitHub.
//
// What it is for: knowing roughly how many people the game reaches. README.md says the rest.
// What it keeps: for each day, how many addresses downloaded that hadn't yet that month, and which version. To tell a new address from one seen already it keeps a mark made from the address and a random
// key. The address itself is never written down, and on the first of each month the marks and the key are deleted.
// What it doesn't do: cookies, scripts, advertising, or noting anything else about who is asking.
// The game itself sends nothing: it has no internet permission.
import { count, forget, latest } from "./count.mjs";

const APK = "https://github.com/Pixel-Interrupt/foreverhome/releases/latest/download/foreverhome.apk";
const LATEST = "https://github.com/Pixel-Interrupt/foreverhome/releases/latest";
const ROBOT = /bot|whatsapp|crawl|spider|slurp|preview|facebookexternalhit|curl|wget|python|monitor/i;

export default {
  async fetch(request, host, run) {
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Not that way.\n", { status: 405, headers: { Allow: "GET, HEAD" } });
    const { pathname, search } = new URL(request.url);
    if (pathname !== "/") return new Response("Nothing here.\n", { status: 404 });
    const address = request.headers.get("CF-Connecting-IP");
    // A person's: the button's own link, followed by a browser. Robots that try every new address on the web, calling
    // themselves browsers, know neither the link's "?apk" nor to say how they are asking.
    const button = search === "?apk" && request.headers.get("Sec-Fetch-Mode") === "navigate";
    if (request.method === "GET" && button && address && !ROBOT.test(request.headers.get("User-Agent") ?? "bot"))
      run.waitUntil(latest(LATEST).then((version) => count(host.DB, address, version, new Date())).catch(() => console.error("a download went uncounted")));   // (never in the way of the download, and never the address)
    return new Response(null, { status: 302, headers: { Location: APK, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  },
  async scheduled(event, host, run) {
    run.waitUntil(forget(host.DB, new Date(event.scheduledTime)));
  },
};
