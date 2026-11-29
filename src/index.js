// sketchflow: a flow over an Excalidraw diagram, compiled to one animated
// SVG; the HTML player, MP4, WebM and GIF are made from that SVG.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import YAML from "yaml";
import { loadScene } from "./scene.js";
import { timeline, glyphs } from "./timeline.js";
import { compile } from "./compile.js";
import { validate } from "./validate.js";
import { player } from "./player.js";
import { openBrowser, exportScene } from "./browser.js";

export const FORMATS = ["svg", "html", "mp4", "webm", "gif"];
export const GIF_ENCODERS = ["gifski", "ffmpeg"];
const PADDING = 24;

// render("deploy.flow.yaml", { formats, outDir, chrome, gifEncoder }) writes
// <outDir>/<output>.<format> for each format and returns their paths.
export async function render(flowPath, opts = {}) {
  // Errors name what is wrong in the flow's terms; the CLI names the flow.
  const flow = YAML.parse(readText(flowPath, "no such file")) ?? {};
  const dir = path.dirname(path.resolve(flowPath));
  // The whole flow is checked, names included, before Chrome opens.
  let sceneJson, scene;
  const getScene = () => {
    sceneJson ??= JSON.parse(readText(path.resolve(dir, flow.scene), `no scene file ${flow.scene}`));
    return (scene ??= loadScene(sceneJson));
  };
  validate(flow, getScene);
  getScene();
  let formats = opts.formats ?? flow.formats ?? ["svg", "html"];
  for (const f of formats) if (!FORMATS.includes(f)) throw new Error(`unknown format "${f}": ${FORMATS.join(", ")}`);
  // --check compares the SVG and HTML, the same bytes every run, with the
  // files on disk, and writes nothing (cli.md R10). Videos are not checked.
  if (opts.check) formats = formats.filter((f) => f === "svg" || f === "html");
  if (opts.gifEncoder && !GIF_ENCODERS.includes(opts.gifEncoder)) throw new Error(`unknown gif encoder "${opts.gifEncoder}": ${GIF_ENCODERS.join(", ")}`);
  // The tools the formats need are checked before Chrome opens, so a
  // missing one fails at once and writes nothing (outputs.md R3, R4).
  const gifEncoder = opts.gifEncoder ?? (onPath("gifski") ? "gifski" : "ffmpeg");
  if ((formats.includes("mp4") || formats.includes("webm")) && !onPath("ffmpeg")) throw new Error("mp4 and webm need ffmpeg on the PATH");
  if (formats.includes("gif") && !onPath(gifEncoder)) {
    throw new Error(opts.gifEncoder ? `--gif-encoder ${gifEncoder} needs ${gifEncoder} on the PATH` : "gif needs gifski or ffmpeg on the PATH");
  }
  const outDir = path.resolve(opts.outDir ?? dir);
  const name = flow.output ?? path.basename(flowPath).replace(/(\.flow)?\.ya?ml$/, "");
  const outBase = path.join(outDir, name);
  if (!opts.check) fs.mkdirSync(outDir, { recursive: true });

  const b = await openBrowser({ chrome: opts.chrome });
  const written = [], stale = [];
  try {
    const ex = await exportScene(b.page, b.base, sceneJson, glyphs(flow), PADDING);
    const shift = [PADDING - ex.minX, PADDING - ex.minY];
    const tl = timeline(flow, scene, shift, [ex.W, ex.H]);
    const svg = await b.page.evaluate(`(${compile.toString()})(${JSON.stringify({ svgText: ex.svg, tl, W: ex.W, H: ex.H })})`);
    const write = (ext, data) => {
      const file = `${outBase}.${ext}`;
      if (!opts.check) { fs.writeFileSync(file, data); written.push(file); return; }
      if (!fs.existsSync(file)) stale.push({ file, why: "missing" });
      else if (!alike(fs.readFileSync(file, "utf8"), data)) stale.push({ file, why: "out of date" });
    };
    if (formats.includes("svg")) write("svg", svg + "\n");
    if (formats.includes("html")) write("html", player(svg, flow.title));
    if (["mp4", "webm", "gif"].some((f) => formats.includes(f))) {
      const fps = flow.fps ?? 12;
      // Each output is exactly its width, drawn at it: the frames are taken
      // from the vector SVG at the widest one asked for, and only ever
      // scaled down (outputs.md R5).
      const widths = { mp4: flow.mp4?.width ?? 1600, webm: flow.webm?.width ?? 1600, gif: flow.gif?.width ?? 1100 };
      const widest = Math.max(...["mp4", "webm", "gif"].filter((f) => formats.includes(f)).map((f) => widths[f]));
      const frames = await grab(b.browser, svg, tl.total, fps, widest / ex.W);
      try {
        const input = ["-v", "error", "-y", "-framerate", String(fps), "-i", path.join(frames, "f%05d.png")];
        const video = (ext, codec) => {
          ffmpeg([...input, "-vf", `scale=${widths[ext]}:-2:flags=lanczos`, ...codec, "-pix_fmt", "yuv420p", `${outBase}.${ext}`]);
          written.push(`${outBase}.${ext}`);
        };
        if (formats.includes("mp4")) video("mp4", ["-c:v", "libx264", "-crf", "24", "-preset", "slow", "-tune", "animation", "-movflags", "+faststart"]);
        if (formats.includes("webm")) video("webm", ["-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-row-mt", "1"]);
        if (formats.includes("gif")) {
          const gfps = flow.gif?.fps ?? 8, gw = widths.gif;
          if (gifEncoder === "gifski") {
            // gifski plays the frames it is given at --fps, so take every
            // (fps / gif fps)th frame. --quality 100: below it, gifski's
            // lossy inter-frame compression leaves faint ghosts of text that
            // has faded out (seen on the deploy example's draw-in).
            const all = fs.readdirSync(frames).filter((f) => f.endsWith(".png")).sort();
            // A GIF faster than the frames repeats some of them, so it
            // still lasts the loop.
            const pick = Array.from({ length: Math.ceil((all.length * gfps) / fps) }, (_, i) => all[Math.min(all.length - 1, Math.floor((i * fps) / gfps))]);
            run("gifski", ["--quiet", "--quality", "100", "--fps", String(gfps), "--width", String(gw), "-o", `${outBase}.gif`, ...pick.map((f) => path.join(frames, f))]);
          } else {
            ffmpeg([...input, "-vf", `fps=${gfps},scale=${gw}:-1:flags=lanczos,split[a][b];` +
              "[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-loop", "0", `${outBase}.gif`]);
          }
          written.push(`${outBase}.gif`);
        }
      } finally {
        fs.rmSync(frames, { recursive: true, force: true });
      }
    }
  } catch (e) {
    // The browser's own messages help only when something went wrong.
    if (!process.env.SKETCHFLOW_DEBUG) for (const m of b.logs) console.error("browser:", m);
    throw e;
  } finally {
    await b.close();
  }
  return { files: written, stale };
}

// Two renders of a flow are alike when they differ only by the fraction of
// a pixel by which text measures differently from one platform to another:
// every word and mark the same, every number within 1.5 (within 0.005 for
// numbers under 2, such as key times and opacities) (cli.md R10).
export function alike(a, b) {
  const num = /-?\d+(?:\.\d+)?/g;
  const [ta, tb] = [a.split(num), b.split(num)];
  if (ta.length !== tb.length || ta.some((t, i) => t !== tb[i])) return false;
  const [na, nb] = [a.match(num) ?? [], b.match(num) ?? []];
  return na.every((x, i) => Math.abs(x - nb[i]) <= (Math.abs(+x) < 2 ? 0.005 : 1.5));
}

function readText(p, missing) {
  try {
    return fs.readFileSync(p, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") throw new Error(missing);
    throw e;
  }
}

// Frames of the animated SVG itself: paused, set to each frame's time by its
// own SMIL clock, and screenshotted, drawn `scale` times its size.
async function grab(browser, svg, total, fps, scale) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sketchflow-"));
  const context = await browser.newContext({ deviceScaleFactor: scale });
  const page = await context.newPage();
  await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:#fff}svg{display:block}</style></head><body>${svg}</body></html>`);
  const [w, h] = await page.evaluate(() => { const s = document.querySelector("svg"); s.pauseAnimations(); return [s.width.baseVal.value, s.height.baseVal.value]; });
  await page.setViewportSize({ width: Math.ceil(w), height: Math.ceil(h) });
  await page.evaluate(() => document.fonts.ready);
  const el = await page.$("svg");
  const n = Math.ceil(total * fps);
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => new Promise((r) => { document.querySelector("svg").setCurrentTime(t); requestAnimationFrame(r); }), i / fps);
    await el.screenshot({ path: path.join(dir, `f${String(i).padStart(5, "0")}.png`) });
  }
  await context.close();
  return dir;
}

const onPath = (cmd) => !spawnSync(cmd, ["--version"], { stdio: "ignore" }).error;
const ffmpeg = (args) => run("ffmpeg", args);

function run(cmd, args) {
  try {
    execFileSync(cmd, args, { stdio: ["ignore", "inherit", "inherit"] });
  } catch (e) {
    if (e.code === "ENOENT") throw new Error(cmd === "ffmpeg" ? "mp4, webm and gif need ffmpeg on the PATH" : `${cmd} is not on the PATH`);
    throw e;
  }
}
