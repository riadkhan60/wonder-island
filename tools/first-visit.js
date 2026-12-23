// What a first visit to the Next.js build downloads: every file the page asks for until the title screen stands, as it
// comes over the wire (the server compresses text) and unpacked, by kind.
//
//   pnpm build && pnpm start --port 3200
//   node tools/first-visit.js http://localhost:3200/
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
(async () => {
  const base = process.argv[2] || "http://localhost:3200/";
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const urls = new Set();
  page.on("request", (r) => { if (r.url().startsWith(base)) urls.add(r.url()); });
  await page.goto(base, { waitUntil: "load" });
  await page.getByRole("button", { name: /play/i }).first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(3000);
  await browser.close();
  const groups = {};
  for (const url of urls) {
    const out = execFileSync("curl", ["-s", "-H", "Accept-Encoding: gzip, br", "-o", "/dev/null", "-w", "%{size_download} %{content_type}", url], { encoding: "utf8" });
    const [size, ...type] = out.trim().split(" ");
    const raw = Number(execFileSync("curl", ["-s", "-o", "/dev/null", "-w", "%{size_download}", url], { encoding: "utf8" }));
    const kind = /javascript/.test(type.join(" ")) ? "js" : /css/.test(type.join(" ")) ? "css" : /font/.test(type.join(" ")) ? "font" : /audio/.test(type.join(" ")) ? "audio" : /html/.test(type.join(" ")) ? "html" : "other";
    groups[kind] ??= { files: 0, wire: 0, raw: 0, biggest: [] };
    groups[kind].files++; groups[kind].wire += Number(size); groups[kind].raw += raw;
    groups[kind].biggest.push([Number(size), url.replace(base, "/").slice(0, 60)]);
  }
  let wire = 0, raw = 0;
  for (const [kind, g] of Object.entries(groups)) {
    wire += g.wire; raw += g.raw;
    const top = g.biggest.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([s, u]) => `${u} ${(s / 1000).toFixed(0)} kB`).join(", ");
    console.log(`${kind.padEnd(6)} ${String(g.files).padStart(3)} files  ${(g.raw / 1000).toFixed(0).padStart(6)} kB raw  ${(g.wire / 1000).toFixed(0).padStart(6)} kB compressed   biggest: ${top}`);
  }
  console.log(`total  ${urls.size} requests, ${(raw / 1e6).toFixed(2)} MB raw, ${(wire / 1e6).toFixed(2)} MB compressed`);
})().catch((e) => { console.error(e); process.exit(1); });
