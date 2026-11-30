// L3 checks for spec/specs/outputs.md: the HTML player, MP4, WebM and GIF.
// Flows over the deploy example's diagram are rendered by the real CLI. The
// player is driven in Chrome; the videos are read with ffprobe, and their
// frames, taken out with ffmpeg, are compared with the SVG at the same
// moment. The checks on missing tools run the CLI with a PATH that has only
// the tools each one names.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { chromium } from "playwright-core";
import { cli, scene, meta, tmp } from "./helpers.js";

const which = (cmd) => spawnSync("which", [cmd], { encoding: "utf8" }).stdout.trim();
const TOOLS = { ffmpeg: which("ffmpeg"), ffprobe: which("ffprobe"), gifski: which("gifski") };
for (const [k, v] of Object.entries(TOOLS)) assert.ok(v, `the L3 checks need ${k} on the PATH`);

const STEPS = `steps:
  - caption: One.
    flows:
      - {path: [developer, ci]}
  - caption: Two.
    zoom: [ci, registry]
    flows:
      - {path: [ci, registry], color: "#1971c2"}
`;
// Defaults everywhere: fps 12, mp4 and webm 1600 wide, GIF 1100 wide at 8.
const MAIN = `title: "A <flow> & its title"\n${STEPS}`;
// The GIF faster than the frames: 16 a second from 8.
const FAST = `fps: 8\ngif: {fps: 16, width: 400}\nmp4: {width: 640}\nwebm: {width: 640}\n${STEPS}`;

let dir, browser, out, fast, fastFf, total, fastTotal;
function flow(name, body) {
  const f = path.join(dir, `${name}.flow.yaml`);
  fs.writeFileSync(f, `scene: ${JSON.stringify(scene)}\n${body}`);
  return f;
}
function render(name, body, formats, extra = [], env) {
  const o = path.join(dir, `out-${name}`);
  const r = cli([flow(name, body), "--formats", formats, "--out", o, ...extra], env ? { env } : {});
  return { ...r, dir: o, file: (ext) => path.join(o, `${name}.${ext}`) };
}
// A PATH holding only these tools (a missing tool is a broken stand-in when
// `broken` names it).
function pathWith(tools, broken = []) {
  const d = fs.mkdtempSync(path.join(dir, "bin-"));
  for (const t of tools) fs.symlinkSync(TOOLS[t], path.join(d, t));
  for (const t of broken) { fs.writeFileSync(path.join(d, t), "#!/bin/sh\nexit 1\n"); fs.chmodSync(path.join(d, t), 0o755); }
  return { ...process.env, PATH: d };
}
const probe = (file) => {
  const j = JSON.parse(execFileSync(TOOLS.ffprobe, ["-v", "error", "-show_entries",
    "stream=codec_name,width,height,pix_fmt,r_frame_rate:format=duration", "-of", "json", file], { encoding: "utf8" }));
  const s = j.streams[0], [n, d] = s.r_frame_rate.split("/").map(Number);
  return { ...s, fps: n / d, duration: +j.format.duration };
};

before(async () => {
  dir = tmp();
  out = render("main", MAIN, "svg,html,mp4,webm,gif");
  assert.equal(out.code, 0, out.err);
  fast = render("fast", FAST, "svg,mp4,webm,gif", ["--gif-encoder", "gifski"]);
  assert.equal(fast.code, 0, fast.err);
  fastFf = render("fastff", FAST, "gif", ["--gif-encoder", "ffmpeg"]);
  assert.equal(fastFf.code, 0, fastFf.err);
  total = meta(fs.readFileSync(out.file("svg"), "utf8")).total;
  fastTotal = meta(fs.readFileSync(fast.file("svg"), "utf8")).total;
  const exe = process.env.SKETCHFLOW_CHROME;
  browser = await chromium.launch(exe ? { executablePath: exe } : { channel: "chrome" });
});
after(() => browser?.close());

// The player, loaded, with a reading of where it is.
async function player() {
  const page = await browser.newPage();
  await page.goto(`file://${out.file("html")}`);
  await page.waitForTimeout(200);
  const at = () => page.evaluate(() => {
    const s = document.querySelector("svg");
    return { t: s.getCurrentTime(), paused: s.animationsPaused(), button: document.getElementById("play").textContent,
      seek: +document.getElementById("seek").value, step: document.getElementById("step").value };
  });
  return { page, at, settle: () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) };
}
const starts = () => meta(fs.readFileSync(out.file("svg"), "utf8")).steps;

test("outputs.md#B1 the HTML page holds the flow's SVG and plays it from the page's load; its title is the flow's", async () => {
  const html = fs.readFileSync(out.file("html"), "utf8");
  assert.ok(html.includes(fs.readFileSync(out.file("svg"), "utf8").trim()), "the SVG is not in the page as it is");
  assert.match(html, /<title>A &lt;flow> &amp; its title<\/title>/);
  const { page, at } = await player();
  const a = await at();
  await page.waitForTimeout(300);
  const b = await at();
  assert.ok(!a.paused && b.t > a.t + 0.2, `${a.t} → ${b.t}`);
  assert.equal(a.button, "Pause");
  await page.close();
});

test("outputs.md#B2 the play button and the space bar pause and resume, wherever the focus is", async () => {
  const { page, at } = await player();
  await page.click("#play");
  assert.equal((await at()).paused, true);
  assert.equal((await at()).button, "Play");
  const t = (await at()).t;
  await page.waitForTimeout(200);
  assert.equal((await at()).t, t, "time moves while paused");
  for (const focus of ["#play", "#next", "#seek", "body"]) {
    await page.focus(focus);
    const was = (await at()).paused;
    await page.keyboard.press(" ");
    assert.equal((await at()).paused, !was, `space with ${focus} focused`);
  }
  await page.close();
});

test("outputs.md#B3 next and previous (buttons and arrow keys) go to a step's start and pause, wrapping round at the ends", async () => {
  const s = starts(), { page, at, settle } = await player();
  const stepAt = async () => { await settle(); const r = await at(); return { i: s.findLastIndex((v) => v <= r.t + 0.02), ...r }; };
  await page.click("#next");
  let r = await stepAt();
  assert.ok(r.paused && r.i === 1 && r.t - s[1] < 0.05, JSON.stringify(r));
  await page.click("#next");
  assert.equal((await stepAt()).i, 0, "next from the last step");
  await page.click("#prev");
  assert.equal((await stepAt()).i, s.length - 1, "previous from the first step");
  await page.click("#prev");
  assert.equal((await stepAt()).i, s.length - 2);
  await page.focus("body");
  await page.keyboard.press("ArrowRight");
  assert.equal((await stepAt()).i, s.length - 1, "→");
  await page.keyboard.press("ArrowLeft");
  assert.equal((await stepAt()).i, s.length - 2, "←");
  await page.close();
});

test("outputs.md#B4 the arrow keys go to the next and previous step even with the scrubber focused", async () => {
  const s = starts(), { page, at, settle } = await player();
  await page.click("#seek", { position: { x: 3, y: 5 } });
  await page.keyboard.press("ArrowRight");
  await settle();
  const r = await at();
  assert.ok(Math.abs(r.t - s[1]) < 0.05, `→ on the scrubber went to ${r.t}, not step 2 at ${s[1]}`);
  await page.keyboard.press("ArrowLeft");
  await settle();
  assert.ok((await at()).t - s[0] < 0.05);
  await page.close();
});

test("outputs.md#B5 the scrubber sets the time and pauses, follows the time while playing, and the readout names the step", async () => {
  const s = starts(), { page, at, settle } = await player();
  await page.waitForTimeout(300);
  await settle();
  let r = await at();
  assert.ok(Math.abs(r.seek - (r.t % total)) < 0.1, `scrubber at ${r.seek}, time ${r.t}`);
  await page.evaluate((v) => { const e = document.getElementById("seek"); e.value = v; e.dispatchEvent(new Event("input")); }, s[1] + 0.5);
  await settle();
  r = await at();
  assert.ok(r.paused && Math.abs(r.t - (s[1] + 0.5)) < 0.02, JSON.stringify(r));
  assert.equal(r.step, `2 / ${s.length}`);
  await page.close();
});

test("outputs.md#B6 mp4 is H.264 and webm VP9, yuv420p, at fps (12 by default), as long as the loop, 1600 wide by default, the SVG's shape", () => {
  const svg = fs.readFileSync(out.file("svg"), "utf8"), [, w, h] = svg.match(/<svg[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"/);
  for (const [ext, codec] of [["mp4", "h264"], ["webm", "vp9"]]) {
    const v = probe(out.file(ext));
    assert.equal(v.codec_name, codec); assert.equal(v.pix_fmt, "yuv420p");
    assert.equal(v.fps, 12, `${ext} fps`);
    assert.ok(Math.abs(v.duration - total) <= 1 / 12 + 0.01, `${ext}: ${v.duration} s, the loop ${total} s`);
    assert.equal(v.width, 1600);
    assert.ok(Math.abs(v.height - (1600 * h) / w) <= 2 && v.height % 2 === 0, `${ext} height ${v.height}`);
  }
});

test("outputs.md#B7 fps, mp4.width and webm.width set the videos' frame rate and width", () => {
  for (const ext of ["mp4", "webm"]) {
    const v = probe(fast.file(ext));
    assert.equal(v.fps, 8); assert.equal(v.width, 640);
    assert.ok(Math.abs(v.duration - fastTotal) <= 1 / 8 + 0.01, `${ext}: ${v.duration} vs ${fastTotal}`);
  }
});

test("outputs.md#B8 the GIF is 1100 wide at 8 a second by default, or gif.width and gif.fps, as long as the loop with either encoder, and loops forever", () => {
  const cases = [[out.file("gif"), 1100, 8, total], [fast.file("gif"), 400, 16, fastTotal], [fastFf.file("gif"), 400, 16, fastTotal]];
  for (const [file, width, fps, loop] of cases) {
    const g = probe(file);
    assert.equal(g.width, width, file);
    assert.equal(g.fps, fps, `${file} plays at ${g.fps} a second`);
    assert.ok(Math.abs(g.duration - loop) <= 1 / fps + 0.06, `${path.basename(path.dirname(file))}: ${g.duration} s, the loop ${loop} s`);
    const bytes = fs.readFileSync(file);
    const i = bytes.indexOf("NETSCAPE2.0");
    assert.ok(i > 0 && bytes[i + 13] === 0 && bytes[i + 14] === 0, `${file} does not loop forever`);
  }
});

// A frame taken out of a video, against the SVG at time t and a quarter
// second later, as pixels on a canvas the video's size (0 to 255 apart):
// over the whole picture, and over the pixels that change between the two.
async function apart(svgFile, t, frame) {
  const page = await browser.newPage();
  await page.setContent(`<html><body style="margin:0">${fs.readFileSync(svgFile, "utf8")}</body></html>`);
  const size = await page.evaluate(() => { const r = document.querySelector("svg").getBoundingClientRect(); return { width: Math.ceil(r.width), height: Math.ceil(r.height) }; });
  await page.setViewportSize(size);
  const shot = async (t) => {
    await page.evaluate((t) => new Promise((r) => { const s = document.querySelector("svg"); s.pauseAnimations(); s.setCurrentTime(t); requestAnimationFrame(() => requestAnimationFrame(r)); }), t);
    return (await page.locator("svg").first().screenshot()).toString("base64");
  };
  const [now, later] = [await shot(t), await shot(t + 0.25)];
  const vid = fs.readFileSync(frame).toString("base64");
  const d = await page.evaluate(async ([a, b, v]) => {
    const load = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); return i; };
    const frame = await load(v), W = frame.width, H = frame.height;
    const px = (img) => { const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
    const [p, q, f] = [px(await load(a)), px(await load(b)), px(frame)];
    const diff = (x, y, i) => (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2])) / 3;
    let all = 0, n = 0, same = 0, other = 0;
    for (let i = 0; i < p.length; i += 4) {
      all += diff(p, f, i);
      if (diff(p, q, i) > 40) { n++; same += diff(p, f, i); other += diff(q, f, i); }
    }
    return { all: all / (p.length / 4), n, same: same / n, other: other / n };
  }, [now, later, vid]);
  await page.close();
  return d;
}
let frameN = 0;
// The frame showing at time t, by its number at a steady `fps` (a GIF may
// hold one frame for several).
const frameOf = (file, t, fps) => {
  const f = path.join(dir, `frame-${frameN++}.png`);
  execFileSync(TOOLS.ffmpeg, ["-v", "error", "-y", "-i", file, "-vf", `fps=${fps},select=eq(n\\,${Math.round(t * fps)})`, "-frames:v", "1", f]);
  return f;
};

test("outputs.md#B9 a frame of the mp4, the webm and the GIF at a moment matches the SVG at that moment", async () => {
  // The camera easing back to the first step, and the second step's token
  // moving: moments a frame starts at, at 12 and at 8 a second.
  // Sample relative to the second step, not the preceding reading hold.
  // Quarter-second boundaries are shared by both 12 and 8 fps.
  const moments = [0.5, Math.ceil((starts()[1] + 1.3) * 4) / 4];
  for (const [file, fps, tol] of [[out.file("mp4"), 12, 4], [out.file("webm"), 12, 4], [out.file("gif"), 8, 6]]) {
    for (const t of moments) {
      const d = await apart(out.file("svg"), t, frameOf(file, t, fps)), at = `${path.extname(file)} at ${t}`;
      assert.ok(d.all < tol, `${at}: ${d.all.toFixed(2)} apart`);
      assert.ok(d.n > 100, `${at}: nothing moves (${d.n} pixels)`);
      assert.ok(d.same * 2 < d.other, `${at}: as close to a moment later (${d.same.toFixed(1)} vs ${d.other.toFixed(1)})`);
    }
  }
});

test("outputs.md#B10 the SVG and HTML need neither ffmpeg nor gifski", () => {
  const r = render("bare", STEPS, "svg,html", [], pathWith([]));
  assert.equal(r.code, 0, r.err);
  assert.ok(fs.existsSync(r.file("svg")) && fs.existsSync(r.file("html")));
});

// A failure for a missing tool: at once, before Chrome, one line naming the
// tool, and nothing written.
function failsFast(r, pattern) {
  assert.equal(r.code, 1, r.err);
  assert.match(r.err, pattern);
  assert.equal(r.err.trim().split("\n").length, 1, `stderr: ${r.err}`);
  assert.ok(!fs.existsSync(r.dir) || fs.readdirSync(r.dir).length === 0, `wrote ${fs.existsSync(r.dir) && fs.readdirSync(r.dir)}`);
}

test("outputs.md#B11 without ffmpeg, a flow asking for mp4 or webm fails at once, naming ffmpeg, and writes nothing", () => {
  for (const f of ["svg,html,mp4", "webm"]) {
    const r = render("noff", STEPS, f, ["--chrome", "/nonexistent/chrome"], pathWith(["gifski"]));
    failsFast(r, /mp4 and webm need ffmpeg on the PATH/);
  }
});

test("outputs.md#B12 the GIF is made by gifski when it is on the PATH, else ffmpeg; with neither, the flow fails at once", () => {
  // gifski alone suffices; ffmpeg alone suffices.
  for (const tools of [["gifski"], ["ffmpeg"]]) {
    const r = render(`gif-${tools}`, STEPS, "gif", [], pathWith(tools));
    assert.equal(r.code, 0, `${tools}: ${r.err}`);
  }
  // A gifski on the PATH is used: a broken one fails the GIF.
  const broken = render("gif-broken", STEPS, "gif", [], pathWith(["ffmpeg"], ["gifski"]));
  assert.equal(broken.code, 1);
  failsFast(render("gif-none", STEPS, "gif", ["--chrome", "/nonexistent/chrome"], pathWith([])), /gif needs gifski or ffmpeg on the PATH/);
});

test("outputs.md#B13 --gif-encoder ffmpeg uses ffmpeg even with gifski on the PATH; --gif-encoder gifski without gifski fails at once", () => {
  const r = render("enc-ff", STEPS, "gif", ["--gif-encoder", "ffmpeg"], pathWith(["ffmpeg"], ["gifski"]));
  assert.equal(r.code, 0, r.err);
  failsFast(render("enc-gs", STEPS, "gif", ["--gif-encoder", "gifski", "--chrome", "/nonexistent/chrome"], pathWith(["ffmpeg"])),
    /--gif-encoder gifski needs gifski on the PATH/);
});

test("outputs.md#B14 a frame is drawn at its output's width from the SVG, not a smaller picture scaled up", async () => {
  // The diagram is narrower than 1600: the mp4's frame should match the SVG
  // drawn 1600 wide, on the pixels where that and a blown-up copy differ.
  const t = 4.75, f = frameOf(out.file("mp4"), t, 12), svg = fs.readFileSync(out.file("svg"), "utf8");
  const shotAt = async (scale) => {
    const ctx = await browser.newContext({ deviceScaleFactor: scale });
    const page = await ctx.newPage();
    await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
    const size = await page.evaluate(() => { const r = document.querySelector("svg").getBoundingClientRect(); return { width: Math.ceil(r.width), height: Math.ceil(r.height) }; });
    await page.setViewportSize(size);
    await page.evaluate((t) => new Promise((r) => { const s = document.querySelector("svg"); s.pauseAnimations(); s.setCurrentTime(t); requestAnimationFrame(() => requestAnimationFrame(r)); }), t);
    const png = (await page.locator("svg").first().screenshot()).toString("base64");
    await ctx.close();
    return [png, size.width];
  };
  const [small, w] = await shotAt(1), [sharp] = await shotAt(1600 / w);
  const page = await browser.newPage();
  const d = await page.evaluate(async ([a, b, v]) => {
    const load = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); return i; };
    const frame = await load(v), W = frame.width, H = frame.height;
    const px = (img) => { const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
    const [p, q, f] = [px(await load(a)), px(await load(b)), px(frame)];
    const diff = (x, y, i) => (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2])) / 3;
    let n = 0, sharp = 0, blown = 0;
    for (let i = 0; i < p.length; i += 4) if (diff(p, q, i) > 40) { n++; sharp += diff(p, f, i); blown += diff(q, f, i); }
    return { n, sharp: sharp / n, blown: blown / n };
  }, [sharp, small, fs.readFileSync(f).toString("base64")]);
  await page.close();
  assert.ok(d.n > 1000, `${d.n} pixels differ`);
  assert.ok(d.sharp * 2 < d.blown, `the frame is ${d.sharp.toFixed(1)} from the sharp drawing, ${d.blown.toFixed(1)} from the blown-up one`);
});
