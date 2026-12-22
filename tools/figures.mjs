// Opens chapters in headless Chrome, saves a picture of every figure and reports
// text that leaves its stage or overlaps other text.
// Usage: node tools/figures.mjs <output folder> <book/chapter> [more chapters] [--width=1280]
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const width = Number(args.find((a) => a.startsWith("--width="))?.slice(8) ?? 1280);
const base = process.env.BOOKS_URL ?? "http://localhost:4200/books/";
const [out, ...chapters] = args.filter((a) => !a.startsWith("--"));
mkdirSync(out, { recursive: true });

const profile = mkdtempSync(path.join(tmpdir(), "figures-"));
const chrome = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank",
]);
const endpoint = await new Promise((resolve) => {
  let log = "";
  chrome.stderr.on("data", (d) => {
    log += d;
    const m = /ws:\/\/\S+/.exec(log);
    if (m) resolve(m[0]);
  });
});
const socket = new WebSocket(endpoint);
await new Promise((r) => (socket.onopen = r));
let id = 0;
const waiting = new Map();
const errors = [];
socket.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) {
    waiting.get(m.id)?.(m.result ?? m.error);
    waiting.delete(m.id);
  } else if (m.method === "Runtime.exceptionThrown") {
    errors.push(m.params.exceptionDetails.exception?.description?.split("\n")[0] ?? m.params.exceptionDetails.text);
  } else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
    errors.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300));
  }
};
const send = (method, params = {}, sessionId) =>
  new Promise((resolve) => {
    waiting.set(++id, resolve);
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const audit = `(async () => {
  await document.fonts.ready;
  const report = [];
  for (const figure of document.querySelectorAll("figure[id]")) {
    const svg = figure.querySelector(".stage svg");
    if (!svg) { report.push({ id: figure.id, problem: "no stage" }); continue; }
    const s = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / s.width;
    const texts = [...svg.querySelectorAll("text")].filter((t) => t.textContent.trim()).map((t) => ({ t: t.textContent.trim().slice(0, 40), b: t.getBoundingClientRect(), size: parseFloat(getComputedStyle(t).fontSize) }));
    const outside = texts.filter(({ b }) => b.left < s.left - 1 || b.right > s.right + 1 || b.top < s.top - 1 || b.bottom > s.bottom + 1).map((x) => x.t);
    const overlaps = [];
    texts.forEach((p, i) => texts.slice(i + 1).forEach((q) => {
      const w = (Math.min(p.b.right, q.b.right) - Math.max(p.b.left, q.b.left)) * k, h = (Math.min(p.b.bottom, q.b.bottom) - Math.max(p.b.top, q.b.top)) * k;
      if (w > 3 && h > 5) overlaps.push(p.t + "  <>  " + q.t);
    }));
    const smallest = Math.min(...texts.map((x) => x.size));
    report.push({ id: figure.id, ...(outside.length && { outside }), ...(overlaps.length && { overlaps: overlaps.slice(0, 8) }), ...(smallest < 10 && { smallestText: smallest }) });
  }
  const page = document.documentElement;
  return { scrollsSideways: page.scrollWidth > innerWidth, mathErrors: document.querySelectorAll(".katex-error").length, report };
})()`;

for (const chapter of chapters) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const call = (m, p) => send(m, p, sessionId);
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Emulation.setDeviceMetricsOverride", { width, height: 1000, deviceScaleFactor: 1, mobile: false });
  errors.length = 0;
  await call("Page.navigate", { url: `${base}${chapter.replace(/\/?$/, "/")}` });
  for (let i = 0; i < 100; i++) {
    const ready = await call("Runtime.evaluate", { expression: "document.readyState==='complete' && document.title!==''" });
    if (ready.result?.value) break;
    await pause(200);
  }
  await pause(1200);
  const { result } = await call("Runtime.evaluate", { expression: audit, awaitPromise: true, returnByValue: true });
  const { report, ...page } = result.value;
  console.log(`\n# ${chapter}`, JSON.stringify(page), errors.length ? `\nconsole errors: ${[...new Set(errors)].join(" | ")}` : "");
  const name = chapter.split("/").pop();
  for (const row of report) {
    const { id: figure, ...problems } = row;
    const box = await call("Runtime.evaluate", {
      expression: `(() => { const f = document.getElementById("${figure}"); f.scrollIntoView({ block: "start" }); const b = (f.querySelector(".stage") ?? f).getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, width: b.width, height: b.height, scale: 1 }; })()`,
      returnByValue: true,
    });
    await pause(250);
    const shot = await call("Page.captureScreenshot", { format: "png", clip: box.result.value, captureBeyondViewport: true });
    writeFileSync(path.join(out, `${name}--${figure}.png`), Buffer.from(shot.data, "base64"));
    console.log(figure, Object.keys(problems).length ? JSON.stringify(problems) : "ok");
  }
  await send("Target.closeTarget", { targetId });
}
socket.close();
chrome.kill();
await pause(300);
rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
process.exit(0); // Chrome helpers can keep the pipe open
