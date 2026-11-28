// Real Chrome, real module worker, real WASM. CDP over an isolated pipe;
// no driver package, no external server, no user browser profile.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { access, mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join, resolve, sep } from "node:path";
import { StringDecoder } from "node:string_decoder";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const candidates = process.env.NETHER_CHROME ? [process.env.NETHER_CHROME] : [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ...process.env.PATH.split(delimiter).flatMap((p) => ["google-chrome", "chromium", "chromium-browser"].map((n) => join(p, n)))
];
let binary;
for (const candidate of candidates) { try { await access(candidate); binary = candidate; break; } catch {} }
assert.ok(binary, "Install Chrome/Chromium or set NETHER_CHROME to its executable");
const profile = await mkdtemp(join(tmpdir(), "nether-browser-"));
let denyWasm = false;
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://localhost");
    const path = resolve(root, "." + decodeURIComponent(url.pathname));
    if (!path.startsWith(resolve(root) + sep)) throw Error("outside root");
    if (denyWasm && path.endsWith(".wasm")) { response.writeHead(503).end(); return; }
    const file = path.endsWith(sep) || url.pathname.endsWith("/") ? join(path, "index.html") : path;
    const type = file.endsWith(".wasm") ? "application/wasm"
      : file.endsWith(".js") ? "text/javascript"
      : file.endsWith(".css") ? "text/css"
      : file.endsWith(".html") ? "text/html"
      : file.endsWith(".json") ? "application/json"
      : file.endsWith(".xml") ? "application/xml"
      : file.endsWith(".txt") ? "text/plain"
      : file.endsWith(".svg") ? "image/svg+xml"
      : file.endsWith(".gif") ? "image/gif"
      : file.endsWith(".woff") ? "font/woff"
      : "application/octet-stream";
    const bytes = await readFile(file);
    response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    response.end(bytes);
  } catch { response.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const chrome = spawn(binary, ["--headless=new", "--remote-debugging-pipe", "--no-first-run",
  "--no-default-browser-check", "--disable-background-networking", "--disable-dev-shm-usage",
  ...(process.env.CI || process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--user-data-dir=${profile}`, "about:blank"],
  { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] });
let serial = 0, buffer = "", session;
const decoder = new StringDecoder("utf8");
const pending = new Map(), exceptions = [], requests = [];
let stderr = "";
chrome.stderr.on("data", (b) => { stderr = (stderr + b).slice(-4000); });
chrome.stdio[4].on("data", (chunk) => {
  buffer += decoder.write(chunk);
  let end;
  while ((end = buffer.indexOf("\0")) >= 0) {
    const message = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject, timer } = pending.get(message.id);
      clearTimeout(timer); pending.delete(message.id);
      if (message.error) reject(Error(JSON.stringify(message.error))); else resolve(message.result);
    } else if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params);
    else if (message.method === "Network.requestWillBeSent") requests.push(message.params.request);
  }
});
function command(method, params = {}, page = true) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => { pending.delete(id); reject(Error(`Chrome timeout: ${method}\n${stderr}`)); }, 20000);
    pending.set(id, { resolve, reject, timer });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, ...(page && session ? { sessionId: session } : {}) }) + "\0");
  });
}
async function evaluate(expression) {
  const result = await command("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function until(expression) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try { if (await evaluate(expression)) return; } catch (e) {
      if (!/context|Cannot find/.test(e.message)) throw e;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw Error(`Page timeout: ${expression}\n${await evaluate("document.body.innerText")}`);
}
const click = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const text = (id) => evaluate(`document.getElementById(${JSON.stringify(id)}).textContent`);
async function bury(source) {
  await evaluate(`document.querySelector('.nc-source').open = true; document.getElementById('source').value = ${JSON.stringify(source)}; document.getElementById('bury').click()`);
  await until("document.getElementById('state').textContent.startsWith('Buried.') || !document.getElementById('diagnostic').hidden");
  assert.equal(await evaluate("document.getElementById('diagnostic').hidden"), true, await text("diagnostic"));
}
async function screenshot(name, selector) {
  if (!process.env.NETHER_SCREENSHOTS) return;
  await mkdir(process.env.NETHER_SCREENSHOTS, { recursive: true });
  const { cssContentSize: size } = await command("Page.getLayoutMetrics");
  const clip = selector ? await evaluate(`(() => {
    const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height, scale: 1 };
  })()`) : { x: 0, y: 0, width: size.width, height: Math.min(size.height, 3000), scale: 1 };
  const { data } = await command("Page.captureScreenshot", { format: "png", captureBeyondViewport: true,
    clip });
  await writeFile(join(process.env.NETHER_SCREENSHOTS, name + ".png"), Buffer.from(data, "base64"));
}
function gifFrameCount(bytes) {
  if (bytes.length < 13 || bytes.subarray(0, 6).toString("ascii") !== "GIF89a") return 0;
  let i = 13;
  if (bytes[10] & 0x80) i += 3 * (1 << ((bytes[10] & 0x07) + 1));
  let frames = 0;
  const skipSubBlocks = () => { while (i < bytes.length && bytes[i] !== 0) i += 1 + bytes[i]; i++; };
  while (i < bytes.length) {
    const b = bytes[i++];
    if (b === 0x3b) break;
    if (b === 0x2c) {
      frames++;
      const packed = bytes[i + 8];
      i += 9;
      if (packed & 0x80) i += 3 * (1 << ((packed & 0x07) + 1));
      i++;
      skipSubBlocks();
    } else if (b === 0x21) {
      i++;
      skipSubBlocks();
    } else break;
  }
  return frames;
}
async function checkImageAspectRatios(context) {
  assert.deepEqual(await evaluate(`(() => {
    const bad = [];
    for (const img of document.images) {
      const r = img.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || img.naturalWidth === 0 || img.naturalHeight === 0) continue;
      const rendered = r.width / r.height;
      const natural = img.naturalWidth / img.naturalHeight;
      if (Math.abs(rendered - natural) / natural >= 0.02) {
        bad.push((img.getAttribute("src") || "") + ": rendered " + rendered.toFixed(3) + " vs natural " + natural.toFixed(3));
      }
    }
    return bad;
  })()`), [], "every image preserves its natural aspect ratio at " + context);
}
async function checkReducedMotionStills(context, lit) {
  const imgs = await evaluate(`[...document.images].map(i => ({
    src: i.getAttribute("src") || "",
    resolved: new URL(i.getAttribute("src") || "", location.href).pathname,
    darkResolved: i.dataset.darkSrc ? new URL(i.dataset.darkSrc, location.href).pathname : null
  }))`);
  const suffix = lit ? "-lit-still.gif" : "-still.gif";
  const bad = [];
  for (const img of imgs) {
    if (!img.resolved.endsWith(".gif")) continue;
    const currentBytes = await readFile(resolve(root, "." + decodeURIComponent(img.resolved)));
    const currentFrames = gifFrameCount(currentBytes);
    if (currentFrames > 1) bad.push(`${img.src} still has ${currentFrames} frames`);
    if (img.darkResolved && img.darkResolved.endsWith(".gif")) {
      const darkBytes = await readFile(resolve(root, "." + decodeURIComponent(img.darkResolved)));
      if (gifFrameCount(darkBytes) > 1 && !img.src.endsWith(suffix)) {
        bad.push(`${img.src} did not switch to ${suffix}`);
      }
    }
  }
  assert.deepEqual(bad, [], "all animated GIFs switch to still frames under prefers-reduced-motion at " + context);
}
async function checkTypeGrid(context) {
  assert.deepEqual(await evaluate(`(() => {
    const allowed = new Set(["8px", "16px", "24px", "32px"]);
    const bad = [];
    for (const el of [document.body, ...document.body.querySelectorAll("*")]) {
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight);
      const ls = cs.letterSpacing === "normal" ? 0 : parseFloat(cs.letterSpacing);
      if (!allowed.has(cs.fontSize) || !Number.isInteger(lh) || !Number.isInteger(ls)) {
        bad.push(el.tagName.toLowerCase() + (el.className ? "." + el.className : "")
          + ":" + cs.fontSize + "/" + cs.lineHeight + "/" + cs.letterSpacing);
        if (bad.length >= 5) break;
      }
    }
    return bad;
  })()`), [], "every element stays on the 8/16/24/32px type grid with integer leading and tracking at " + context);
}
try {
  const { targetId } = await command("Target.createTarget", { url: "about:blank" }, false);
  ({ sessionId: session } = await command("Target.attachToTarget", { targetId, flatten: true }, false));
  await command("Page.enable"); await command("Runtime.enable"); await command("Network.enable");
  await command("Page.bringToFront");
  await command("Emulation.setFocusEmulationEnabled", { enabled: true });
  await command("Browser.grantPermissions", { origin, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] }, false);
  for (const width of [1248, 768, 390, 320]) {
    await command("Emulation.setDeviceMetricsOverride", { width, height: 1000, deviceScaleFactor: 1, mobile: width < 500 });
    for (const path of ["/site/", "/site/releases.html", "/site/search.html", "/site/spec/index.html", "/site/spec/all.html", "/site/spec/00-overview.html", "/site/specimen.html", "/site/in-memoriam.html", "/site/manual/index.html", "/site/manual/00-a-way-in.html"]) {
      await command("Page.navigate", { url: origin + path });
      await until("document.readyState === 'complete' && location.pathname === " + JSON.stringify(path));
      await evaluate("document.fonts.ready");
      assert.equal(await evaluate('document.fonts.check(\'16px "Nether 8"\')'), true);
      assert.ok(
        await evaluate(`document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollWidth <= ${width} && innerWidth <= ${width}`),
        path + " overflows at " + width
      );
      assert.ok(await evaluate("[...document.images].every(i => i.complete && i.naturalWidth > 0)"), "missing site graphic");
      await checkImageAspectRatios(path + "@" + width + ":dark");
      assert.equal(await evaluate("document.querySelector('.directory-drawer').open"), width > 1050);
      await evaluate("document.querySelector('.directory-drawer summary').focus()");
      await command("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", text: "\r" });
      await command("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter" });
      assert.equal(await evaluate("document.querySelector('.directory-drawer').open"), width <= 1050);
      await click(".directory-drawer summary");
      await click("[data-lamp-toggle]");
      assert.equal(await evaluate("document.documentElement.dataset.lamp"), "lit");
      assert.equal(await evaluate("document.querySelector('[data-lamp-toggle]').getAttribute('aria-pressed')"), "true");
      await until("[...document.images].every(i => i.complete && i.naturalWidth > 0)");
      assert.ok(await evaluate("[...document.querySelectorAll('img[data-lit-src]')].every(i => i.getAttribute('src') === i.dataset.litSrc)"), "graphics follow the lamp");
      await checkImageAspectRatios(path + "@" + width + ":lit");
      if (width === 1248 && path === "/site/") await screenshot("site-lamp-lit");
      await click("[data-lamp-toggle]");
      await until("[...document.images].every(i => i.complete && i.naturalWidth > 0)");
      assert.deepEqual(await evaluate(`(() => {
        const c = document.createElement("canvas").getContext("2d");
        return [8, 16, 24, 32].map(size => {
          c.font = size + 'px "Nether 8"';
          return c.measureText(".").actualBoundingBoxLeft === -size / 4
            && ["W", "i", ".", " ", "■", "▸"].every(ch => c.measureText(ch).width === size * 7 / 8);
        });
      })()`), [true, true, true, true], "fixed advance at every pixel size");
      // 0231: the bold is drawn, so it is a face the browser has rather than
      // one it invents. A synthetic bold is wider, and on a site made of
      // columns a wider bold moves every listing wherever a keyword is.
      assert.equal(await evaluate('document.fonts.check(\'bold 16px "Nether 8"\')'), true, "the bold face is loaded");
      assert.equal(await evaluate("getComputedStyle(document.body).fontSynthesis"), "none", "synthesis is off");
      assert.deepEqual(await evaluate(`(() => {
        const c = document.createElement("canvas").getContext("2d");
        const text = "MUST bury 0x1f — strata@8";
        return [8, 16, 24, 32].map(size => {
          c.font = size + 'px "Nether 8"';
          const plain = c.measureText(text).width;
          c.font = 'bold ' + size + 'px "Nether 8"';
          return c.measureText(text).width === plain && plain === text.length * size * 7 / 8;
        });
      })()`), [true, true, true, true], "a bold run measures what the same text measures unbolded");
      assert.equal(await evaluate(`(() => {
        const one = document.createElement("span"), two = document.createElement("strong");
        one.textContent = two.textContent = "bury the whole of it 0123";
        for (const el of [one, two]) { el.style.position = "absolute"; el.style.whiteSpace = "pre"; document.body.append(el); }
        const same = one.getBoundingClientRect().width === two.getBoundingClientRect().width;
        one.remove(); two.remove();
        return same;
      })()`), true, "a strong run is the same width in the page");
      await checkTypeGrid(path + "@" + width);
      if (path.includes("/spec/")) {
        assert.equal(await evaluate("document.querySelectorAll('nav.contents li').length"), 12);
        if (path.endsWith("/index.html")) {
          assert.equal(await evaluate("document.querySelectorAll('nav.contents [aria-current=page]').length"), 0);
          assert.equal(await evaluate("document.querySelectorAll('nav.contents a').length"), 12);
          assert.equal(await evaluate("document.querySelectorAll('main tbody tr').length"), 12);
          assert.ok(await evaluate("Boolean(document.querySelector('a[href=\"all.html\"]'))"), "spec index links to single-page edition");
          assert.ok(await evaluate("Boolean(document.querySelector('.box.shout a[href*=\"71-canonical-encoding\"]'))"));
        } else if (path.endsWith("/all.html")) {
          assert.equal(await evaluate("document.querySelectorAll('nav.contents a').length"), 12);
          assert.equal(await evaluate("document.querySelectorAll('section.spec-chapter').length"), 12);
          assert.ok(await evaluate("[...document.querySelectorAll('nav.contents a')].every(a => document.getElementById(a.hash.slice(1)))"), "spec/all directory anchors resolve");
          assert.equal(await evaluate("(() => { const ids = [...document.querySelectorAll('[id]')].map(e => e.id); return new Set(ids).size === ids.length; })()"), true, "spec/all has zero duplicate IDs");
        } else {
          assert.equal(await evaluate("document.querySelectorAll('nav.contents [aria-current=page]').length"), 1);
          assert.equal(await evaluate("document.querySelectorAll('nav.contents a').length"), 11);
        }
      } else if (path.endsWith("/search.html")) {
        assert.equal(await evaluate("document.getElementById('search-panel').hidden"), false, "search panel is active when JS is enabled");
        assert.equal(await evaluate("document.querySelectorAll('#static-index ul').length"), 3, "static index covers spec, manual and releases");
        if (width === 1248) {
          await until("document.getElementById('search-status').textContent.includes('indexed headings ready')");
          await evaluate("const el = document.getElementById('search-input'); el.value = 'orpheus'; el.dispatchEvent(new Event('input', { bubbles: true }));");
          await until("document.querySelectorAll('#search-results .search-result').length > 0");
          assert.equal(await evaluate("document.getElementById('static-index').hidden"), true, "static index hides during active query");
          assert.ok(await evaluate("document.querySelectorAll('#search-results mark').length > 0"), "matching terms are highlighted");
          await click(".search-filter[data-scope='spec']");
          await until("[...document.querySelectorAll('#search-results .search-result-meta')].every(m => m.textContent.startsWith('spec'))");
          await click("#search-clear");
          assert.equal(await evaluate("document.getElementById('static-index').hidden"), false, "clearing search restores static index");
        }
      } else if (path.includes("/manual/")) {
        assert.equal(await evaluate("document.querySelectorAll('nav.contents li').length"), 10);
        if (path.endsWith("/index.html")) {
          assert.equal(await evaluate("document.querySelectorAll('nav.contents [aria-current=page]').length"), 0);
          assert.equal(await evaluate("document.querySelectorAll('nav.contents a').length"), 10);
          assert.equal(await evaluate("document.querySelectorAll('.chapters a.chapter').length"), 10);
          assert.equal(await evaluate("document.querySelectorAll('.chapters .chapter-idea').length"), 10);
        } else {
          assert.equal(await evaluate("document.querySelectorAll('nav.contents [aria-current=page]').length"), 1);
          assert.equal(await evaluate("document.querySelectorAll('nav.contents a').length"), 9);
        }
      } else if (path.endsWith("/specimen.html")) {
        assert.equal(await evaluate("document.querySelectorAll('.glyph-card').length"), 140);
        assert.equal(await evaluate("document.querySelectorAll('pre.glyph-grid').length"), 280);
        assert.ok(await evaluate(`(() => {
          return [...document.querySelectorAll('pre.glyph-grid')].every(g => {
            const r = g.getBoundingClientRect();
            return g.scrollWidth <= g.clientWidth && r.left >= 0 && r.right <= innerWidth;
          });
        })()`), "specimen 8x8 grids fit without overflowing at " + width);
        assert.ok(await evaluate(`(() => {
          return [...document.querySelectorAll('.glyph-card')].every(card => {
            return [8, 16, 24, 32].every(px => {
              const reg = card.querySelector('span.s' + px);
              const bol = card.querySelector('strong.s' + px);
              return reg && bol
                && getComputedStyle(reg).fontSize === px + 'px'
                && getComputedStyle(bol).fontSize === px + 'px'
                && reg.getBoundingClientRect().width === bol.getBoundingClientRect().width;
            });
          });
        })()`), "every glyph card renders 8/16/24/32px in both weights at equal advance");
        if (width === 1248) {
          for (const [idx, px] of [8, 16, 24, 32].entries()) {
            await screenshot(`face-${px}px-chrome-1248w-dpr1-dark`, `.specimen-scale .scale-row:nth-of-type(${idx + 1})`);
          }
          for (const dpr of [1, 2]) {
            await command("Emulation.setDeviceMetricsOverride", { width: 1248, height: 1000, deviceScaleFactor: dpr, mobile: false });
            assert.deepEqual(await evaluate(`(() => {
              const dpr = window.devicePixelRatio;
              const bad = [];
              for (const size of [8, 16, 24, 32]) {
                for (const weight of ["normal", "bold"]) {
                  for (const ch of "08BDOPQRabdegopq") {
                    const c = document.createElement("canvas");
                    const w = Math.ceil(size * dpr), h = Math.ceil(size * dpr);
                    c.width = w; c.height = h;
                    const ctx = c.getContext("2d");
                    ctx.scale(dpr, dpr);
                    ctx.font = weight + ' ' + size + 'px "Nether 8"';
                    ctx.textBaseline = "top";
                    ctx.fillStyle = "#ffffff";
                    ctx.fillText(ch, 0, 0);
                    const data = ctx.getImageData(0, 0, w, h).data;
                    let open = false;
                    for (let y = 0; y < h && !open; y++) {
                      let state = 0;
                      for (let x = 0; x < w; x++) {
                        const a = data[(y * w + x) * 4 + 3];
                        if (state === 0 && a >= 200) state = 1;
                        else if (state === 1 && a < 100) state = 2;
                        else if (state === 2 && a >= 200) { open = true; break; }
                      }
                    }
                    if (!open) bad.push(weight + "@" + size + ":" + ch);
                  }
                }
              }
              return bad;
            })()`), [], "closed-loop counters stay open at 8/16/24/32px in both weights at dpr " + dpr);
            await screenshot(`face-scale-chrome-1248w-dpr${dpr}-dark`, ".specimen-scale");
            await click("[data-lamp-toggle]");
            await screenshot(`face-scale-chrome-1248w-dpr${dpr}-lit`, ".specimen-scale");
            await click("[data-lamp-toggle]");
          }
          for (const zoom of [1.25, 1.5]) {
            await command("Emulation.setDeviceMetricsOverride", { width: 1248, height: 1000, deviceScaleFactor: zoom, mobile: false });
            await screenshot(`face-scale-chrome-1248w-zoom${Math.round(zoom * 100)}-dark`, ".specimen-scale");
          }
          await command("Emulation.setDeviceMetricsOverride", { width: 1248, height: 1000, deviceScaleFactor: 1, mobile: false });
        } else if (width === 390) {
          for (const dpr of [1, 2]) {
            await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: dpr, mobile: true });
            await screenshot(`face-scale-chrome-390w-dpr${dpr}-dark`, ".specimen-scale");
            await click("[data-lamp-toggle]");
            await screenshot(`face-scale-chrome-390w-dpr${dpr}-lit`, ".specimen-scale");
            await click("[data-lamp-toggle]");
          }
          await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 1000, deviceScaleFactor: 1, mobile: true });
        }
      } else if (path === "/site/") {
        assert.equal(await evaluate("document.querySelector('img.hero').naturalWidth"), 600);
        // 28px is `2rem` at the root size site/nether.css sets. The chip is
        // decoration and takes the air out with everything else; it is not on
        // the eight-pixel drawing grid and has no reason to be.
        assert.ok(await evaluate("[...document.querySelectorAll('.swatches > div')].every(s => getComputedStyle(s, '::before').height === '28px' && getComputedStyle(s, '::before').backgroundColor !== 'rgba(0, 0, 0, 0)')"), "swatches show the live tokens");
        await command("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
        await until("document.querySelector('img.hero').getAttribute('src').endsWith('-still.gif') && [...document.images].every(i => i.complete && i.naturalWidth > 0)");
        assert.match(await evaluate("document.querySelector('img.descent').getAttribute('src')"), /-still.gif$/);
        await checkReducedMotionStills(path + "@" + width + ":dark", false);
        if (width === 1248) await screenshot("strata-dark", "img.descent");
        await click("[data-lamp-toggle]");
        await until("document.querySelector('img.hero').getAttribute('src').endsWith('-lit-still.gif') && [...document.images].every(i => i.complete && i.naturalWidth > 0)");
        await checkReducedMotionStills(path + "@" + width + ":lit", true);
        if (width === 1248) {
          await screenshot("strata-light", "img.descent");
          await screenshot("palette-light", ".swatches");
        }
        await click("[data-lamp-toggle]");
        await command("Emulation.setEmulatedMedia", { features: [] });
        await until("document.querySelector('img.hero').getAttribute('src').endsWith('/hero.gif') && [...document.images].every(i => i.complete && i.naturalWidth > 0)");
        assert.ok(await evaluate("[...document.querySelectorAll('.desk-directory a')].every(a => document.getElementById(a.hash.slice(1)))"));
        await click(".complaints summary");
        assert.equal(await evaluate("document.querySelector('.complaints').open"), true);
        assert.match(await evaluate("document.querySelector('.complaints').textContent"), /No complaint was sent/);
        await click(".complaints summary");
      }
      if (path !== "/site/" && width === 1248) {
        await command("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
        await until("[...document.querySelectorAll('img[data-still]')].every(i => i.getAttribute('src').endsWith('-still.gif')) && [...document.images].every(i => i.complete && i.naturalWidth > 0)");
        await checkReducedMotionStills(path + "@" + width + ":dark", false);
        await command("Emulation.setEmulatedMedia", { features: [] });
        await until("[...document.querySelectorAll('img[data-still]')].every(i => !i.getAttribute('src').endsWith('-still.gif')) && [...document.images].every(i => i.complete && i.naturalWidth > 0)");
      }
      const shotPrefix = path === "/site/spec/index.html" ? "spec-index-"
        : path === "/site/spec/all.html" ? "spec-all-"
        : path.includes("/spec/") ? "spec-"
        : path === "/site/manual/index.html" ? "manual-index-"
        : path.includes("/manual/") ? "manual-"
        : path.endsWith("/releases.html") ? "releases-"
        : path.endsWith("/search.html") ? "search-"
        : path.endsWith("/specimen.html") ? "specimen-"
        : path.endsWith("/in-memoriam.html") ? "in-memoriam-"
        : "site-";
      await screenshot(shotPrefix + width);
      if (path === "/site/spec/00-overview.html") {
        await evaluate("document.querySelector('.directory-drawer').open = true");
        await click('nav.contents a[href="02-calculus.html"]');
        await until("location.pathname === '/site/spec/02-calculus.html' && document.readyState === 'complete'");
        assert.match(await evaluate("document.querySelector('nav.contents [aria-current]').textContent"), /calculus/);
      } else if (path.endsWith("/releases.html")) {
        assert.equal(await evaluate("document.querySelectorAll('nav.contents .directory-group').length"), 2, "releases directory separates guide and changelog");
        assert.ok(await evaluate("[...document.querySelectorAll('nav.contents a')].every(a => document.getElementById(a.hash.slice(1)))"), "releases directory anchors resolve");
        assert.ok(await evaluate("document.querySelectorAll('figure.listing figcaption .copy-btn').length > 0"), "releases listings get copy buttons");
        if (width === 1248) {
          await click("figure.listing figcaption .copy-btn");
          await until("document.querySelector('figure.listing figcaption .copy-btn').hasAttribute('data-copied')");
          assert.equal(await evaluate("document.querySelector('figure.listing figcaption .copy-btn').textContent"), "copied");
          assert.match(await evaluate("navigator.clipboard.readText()"), /curl -fsSLO/);
        }
        await evaluate("document.querySelector('.directory-drawer').open = true");
        await click('nav.contents a[href="#install"]');
        assert.equal(await evaluate("location.hash"), "#install");
      } else if (path.endsWith("/specimen.html")) {
        assert.ok(await evaluate("[...document.querySelectorAll('nav.contents a')].every(a => document.getElementById(a.hash.slice(1)))"));
        await evaluate("document.querySelector('.directory-drawer').open = true");
        await click('nav.contents a[href="#symbols"]');
        assert.equal(await evaluate("location.hash"), "#symbols");
      } else if (path === "/site/") {
        if (width === 1248) {
          await evaluate("document.querySelectorAll('figure.listing')[2].querySelector('.copy-btn').click()");
          await until("document.querySelectorAll('figure.listing')[2].querySelector('.copy-btn').hasAttribute('data-copied')");
          assert.equal(await evaluate("navigator.clipboard.readText()"), "nether bury hello.nc\nnether lamp efed9b2a");
        }
        await click('.arrival-actions a[href="#install"]');
        assert.equal(await evaluate("location.hash"), "#install");
      }
    }
  }
  await command("Emulation.setDeviceMetricsOverride", { width: 1248, height: 1000, deviceScaleFactor: 1, mobile: false });
  await command("Page.navigate", { url: origin + "/site/search.html?q=stratum" });
  await until("location.pathname === '/site/search.html' && document.querySelectorAll('#search-results .search-result').length > 0");
  assert.equal(await evaluate("document.getElementById('search-input').value"), "stratum");
  await command("Emulation.setScriptExecutionDisabled", { value: true });
  await command("Page.navigate", { url: origin + "/site/spec/00-overview.html" });
  await until("location.pathname === '/site/spec/00-overview.html' && document.readyState === 'complete'");
  assert.equal(await evaluate("document.querySelector('.directory-drawer').open"), true, "directory works without JavaScript");
  assert.equal(await evaluate("document.querySelectorAll('.copy-btn').length"), 0, "no dead copy buttons without JavaScript");
  await command("Page.navigate", { url: origin + "/site/search.html" });
  await until("location.pathname === '/site/search.html' && document.readyState === 'complete'");
  assert.equal(await evaluate("document.getElementById('search-panel').hidden"), true, "search input stays hidden without JavaScript");
  assert.equal(await evaluate("document.getElementById('static-index').hidden"), false, "full static index is visible without JavaScript");
  assert.equal(await evaluate("document.querySelectorAll('#static-index ul:nth-of-type(1) li').length"), 12, "all 12 spec sections listed without JavaScript");
  assert.equal(await evaluate("document.querySelectorAll('#static-index ul:nth-of-type(2) li').length"), 10, "all 10 manual chapters listed without JavaScript");
  await command("Emulation.setScriptExecutionDisabled", { value: false });
  console.log("browser: site graphics, spec contents, offline search, print spec and fixed font metrics at desktop/mobile sizes");
  await command("Emulation.setDeviceMetricsOverride", { width: 1248, height: 1000, deviceScaleFactor: 1, mobile: false });
  await command("Page.navigate", { url: origin + "/web/necropolis/" });
  await until("document.getElementById('state')?.textContent.startsWith('Buried.')");
  await evaluate("document.fonts.ready");
  assert.match(await text("summary"), /1 hole/);
  assert.equal(await text("selected-title"), "Trace");
  assert.equal(await evaluate("document.getElementById('home').disabled"), true, "Return to trace is disabled at root");
  assert.equal(await evaluate("document.documentElement.dataset.lamp"), "out");
  assert.equal(await evaluate("document.querySelector('[data-lamp-toggle]').getAttribute('aria-pressed')"), "false");
  await click("[data-lamp-toggle]");
  assert.equal(await evaluate("document.documentElement.dataset.lamp"), "lit");
  assert.equal(await evaluate("localStorage.getItem('nc-lamp')"), "lit");
  assert.equal(await evaluate("document.querySelector('[data-lamp-toggle]').getAttribute('aria-pressed')"), "true");
  assert.equal(await evaluate("document.querySelector('[data-lamp-state]').textContent"), "lit");
  await command("Page.reload");
  await until("document.readyState === 'complete' && document.getElementById('state')?.textContent.startsWith('Buried.')");
  assert.equal(await evaluate("document.documentElement.dataset.lamp"), "lit", "lamp preference restores across reload");
  assert.equal(await evaluate("document.querySelector('[data-lamp-toggle]').getAttribute('aria-pressed')"), "true");
  assert.equal(await evaluate("document.querySelector('[data-lamp-state]').textContent"), "lit");
  await click("[data-lamp-toggle]");
  assert.equal(await evaluate("document.documentElement.dataset.lamp"), "out");
  assert.equal(await evaluate("localStorage.getItem('nc-lamp')"), "out");
  assert.equal(await evaluate("document.querySelector('[data-lamp-toggle]').getAttribute('aria-pressed')"), "false");
  await until("document.querySelectorAll('.nc-wire').length > 0");
  await checkTypeGrid("/web/necropolis/@1248");
  await screenshot("trace-desktop");
  console.log("browser: real worker burial, lamp persistence and desktop graph");

  const rootId = await text("identity");
  await click("#copy");
  await until("document.getElementById('copy').textContent === 'Copied'");
  assert.equal(await text("copy"), "Copied");
  assert.equal(await text("state"), "Full cairn copied.");
  await click(".nc-root-hole");
  assert.equal(await text("selected-title"), "Hole");
  assert.equal(await evaluate("document.getElementById('home').disabled"), false, "Return to trace is enabled away from root");
  assert.match(await text("detail"), /read\("main.nc"\)/);
  assert.match(await evaluate("document.querySelector('.nc-excerpt mark').textContent"), /read/);
  const holeId = await text("identity");
  await screenshot("hole-desktop");
  await click('#outgoing [data-kind="Str"]');
  assert.match(await text("detail"), /main.nc/);
  await command("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowLeft", code: "ArrowLeft", modifiers: 1 });
  await command("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowLeft", code: "ArrowLeft", modifiers: 1 });
  await until(`document.getElementById('identity').textContent === ${JSON.stringify(holeId)}`);
  assert.equal(await text("identity"), holeId);
  await command("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight", code: "ArrowRight", modifiers: 1 });
  await command("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowRight", code: "ArrowRight", modifiers: 1 });
  await until("document.getElementById('selected-title').textContent === 'Str'");
  await evaluate("document.getElementById('back').focus()");
  assert.equal(await evaluate("document.activeElement.id"), "back");
  await command("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", text: "\r", unmodifiedText: "\r", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
  await command("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await until(`document.getElementById('identity').textContent === ${JSON.stringify(holeId)}`);
  assert.equal(await text("identity"), holeId);
  await click("#forward"); assert.equal(await text("selected-title"), "Str");
  await click("#home"); assert.equal(await text("identity"), rootId);
  assert.equal(await evaluate("document.getElementById('home').disabled"), true, "Return to trace is disabled again at root");
  await click(".nc-root-deposit"); await click('#outgoing [data-kind="Bytes"]');
  assert.match(await text("detail"), /a deposit that happened/);
  assert.equal(await evaluate("[...document.querySelectorAll('#detail button')].find(b => b.textContent === 'Text').getAttribute('aria-pressed')"), "true");
  assert.equal(await evaluate("[...document.querySelectorAll('#detail button')].find(b => b.textContent === 'Hex').getAttribute('aria-pressed')"), "false");
  console.log("browser: hole, argument, source span, deposit and keyboard history");

  await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await click(".nc-root-hole");
  assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollWidth <= 390 && innerWidth <= 390"), "mobile overflows horizontally");
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.nc-wires')).display"), "none");
  assert.equal(await evaluate("getComputedStyle(document.getElementById('selected')).order"), "-1");
  await checkTypeGrid("/web/necropolis/@390");
  await screenshot("hole-mobile");
  console.log("browser: 390px layout, same relationships, no horizontal overflow");

  await bury('U0 f() { "é雪"; "<img src=x onerror=alert(1)>"; } demand f();');
  await click(".nc-root-deposit:nth-child(2)");
  await click('#outgoing [data-kind="Str"]');
  assert.match(await text("detail"), /<img src=x/);
  assert.equal(await evaluate("document.querySelectorAll('#detail img').length"), 0);
  console.log("browser: hostile source and values are text, never markup");

  await bury(`U0 f() { ${Array.from({ length: 30 }, (_, i) => `${i};`).join(" ")} } demand f();`);
  assert.equal(await evaluate("document.querySelectorAll('#outgoing .nc-object').length"), 12);
  await click("#outgoing .nc-more");
  assert.equal(await evaluate("document.querySelectorAll('#outgoing .nc-object').length"), 24);
  assert.equal(await evaluate("document.activeElement.className"), "nc-object");
  await click("#outgoing .nc-more");
  assert.equal(await evaluate("document.querySelectorAll('#outgoing .nc-object').length"), 32);
  console.log("browser: large neighbourhoods expand in bounded steps and retain focus");

  const previous = await text("trace-title");
  await evaluate("document.getElementById('source').value = 'demand missing;'; document.getElementById('bury').click()");
  await until("!document.getElementById('diagnostic').hidden");
  assert.equal(await text("trace-title"), previous);
  assert.match(await text("state"), /previous trace/);
  await evaluate("document.getElementById('source').value = 'demand 1;'; document.getElementById('bury').click(); document.getElementById('cancel').click()");
  assert.match(await text("state"), /Cancelled/);
  assert.equal(await text("trace-title"), previous);
  await evaluate("document.getElementById('source').value = 'demand 1;'; document.getElementById('bury').click(); document.getElementById('source').value = 'demand 2;'; document.getElementById('bury').click()");
  await until("document.getElementById('state').textContent.startsWith('Buried.')");
  await click('#outgoing .nc-object');
  assert.match(await text("detail"), /demand 2;/);
  console.log("browser: failure preserves the prior trace; cancel/restart discards stale work");

  await bury("");
  assert.match(await text("summary"), /0 holes/);
  assert.equal(await evaluate("document.querySelectorAll('#roots button').length"), 0);
  denyWasm = true;
  await click("#bury");
  await until("!document.getElementById('diagnostic').hidden");
  assert.match(await text("diagnostic"), /Burial unavailable/);
  denyWasm = false;
  await bury("demand 3;");
  const beforeShortcut = await text("trace-title");
  await evaluate("document.querySelector('.nc-source').open = true; const s = document.getElementById('source'); s.value = 'demand 4;'; s.focus();");
  await command("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", modifiers: 2, windowsVirtualKeyCode: 13 });
  await command("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", modifiers: 2, windowsVirtualKeyCode: 13 });
  await until(`document.getElementById('trace-title').textContent !== ${JSON.stringify(beforeShortcut)} && document.getElementById('state').textContent.startsWith('Buried.')`);
  await click("#outgoing .nc-object");
  assert.match(await text("detail"), /demand 4;/);

  // Guided examples and shareable #src= URL hashes.
  await evaluate("document.querySelector('.nc-source').open = true");
  assert.equal(await evaluate("document.querySelectorAll('.nc-example[data-example]').length"), 4, "four guided example buttons");
  await click(".nc-example[data-example='pure-deposit']");
  await until("document.getElementById('state').textContent.startsWith('Buried.') && document.getElementById('summary').textContent.includes('depth 0')");
  assert.match(await text("summary"), /0 holes/);
  await click(".nc-example[data-example='orpheus-refusal']");
  await until("!document.getElementById('diagnostic').hidden");
  assert.match(await text("diagnostic"), /cannot look at a shade from stratum 5 at depth 0/);
  await click(".nc-example[data-example='loop-fold']");
  await until("document.getElementById('state').textContent.startsWith('Buried.') && document.getElementById('diagnostic').hidden");
  assert.match(await text("summary"), /depth 0/);
  await click(".nc-root-deposit");
  await click("#outgoing .nc-object");
  assert.match(await text("detail"), /\b55\b/);
  await click("#share");
  await until("document.getElementById('share').textContent === 'Link copied'");
  assert.match(await evaluate("location.hash"), /^#src=[A-Za-z0-9_-]+$/);
  const sharedUrl = await evaluate("navigator.clipboard.readText()");
  assert.ok(sharedUrl.startsWith(origin + "/web/necropolis/#src="), "copied URL carries #src= hash");
  await command("Page.navigate", { url: origin + "/site/" });
  await until("location.pathname === '/site/'");
  await command("Page.navigate", { url: sharedUrl });
  await until("location.pathname === '/web/necropolis/' && document.getElementById('state')?.textContent.startsWith('Buried.')");
  assert.equal(await evaluate("document.querySelector('.nc-source').open"), true, "shared URL opens the source panel");
  assert.match(await evaluate("document.getElementById('source').value"), /sum_to\(10\)/);
  assert.match(await text("summary"), /depth 0/);

  assert.deepEqual(exceptions, [], "uncaught browser exceptions");
  assert.ok(requests.every((r) => r.url.startsWith(origin) || r.url.startsWith("data:")), "page made an external request");
  assert.ok(requests.every((r) => r.method === "GET"), "page sent data");
  console.log("browser: empty trace, guided examples, shareable URL hash, module-load failure and recovery; no external requests");
} finally {
  for (const { timer } of pending.values()) clearTimeout(timer);
  chrome.kill();
  await new Promise((resolve) => {
    if (chrome.exitCode !== null) { resolve(); return; }
    const killer = setTimeout(() => { chrome.kill("SIGKILL"); resolve(); }, 5000);
    chrome.once("exit", () => { clearTimeout(killer); resolve(); });
  });
  await new Promise((resolve) => server.close(resolve));
  // Chrome's helpers can finish profile writes after the parent exits.
  // Retry transient directory races, but still fail if cleanup cannot finish.
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
