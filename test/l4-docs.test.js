// L4 checks for spec/specs/cli.md R10 (`--check`) and spec/specs/docs.md:
// installing from git, the Action, the examples gallery and the 1.0 corpus.
// Everything runs as a user runs it: the real CLI, the Action's own script
// in a scratch git repository, npm installing from this repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import YAML from "yaml";
import { cli, root, tmp } from "./helpers.js";

const EX = path.join(root, "examples");
// A copy of an example (its scene and flow, and its outputs unless `bare`)
// in a folder of its own.
function copy(name, dir = tmp(), bare = false) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(path.join(EX, name))) {
    if (bare && !/\.(excalidraw|flow\.yaml)$/.test(f)) continue;
    fs.copyFileSync(path.join(EX, name, f), path.join(dir, f));
  }
  return dir;
}
const recaption = (flow) => fs.writeFileSync(flow, fs.readFileSync(flow, "utf8").replace("caption: The browser asks", "caption: Now the browser asks"));
const snapshot = (dir) => Object.fromEntries(fs.readdirSync(dir).sort().map((f) => [f, fs.readFileSync(path.join(dir, f), "utf8")]));

test("cli.md#B10 --check on a flow whose SVG and HTML are current exits 0, prints nothing, and touches neither", () => {
  const dir = copy("request"), svg = path.join(dir, "request.svg");
  const before = fs.statSync(svg).mtimeMs;
  const r = cli([path.join(dir, "request.flow.yaml"), "--check"]);
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out, "");
  assert.equal(fs.statSync(svg).mtimeMs, before);
});

test("cli.md#B11 after the caption changes, --check names the SVG and HTML as out of date, exits 1, and leaves them be", () => {
  const dir = copy("request"), flow = path.join(dir, "request.flow.yaml");
  recaption(flow);
  const was = snapshot(dir);
  const r = cli([flow, "--check"]);
  assert.equal(r.code, 1, r.err);
  for (const ext of ["svg", "html"]) assert.match(r.err, new RegExp(`request\\.${ext} is out of date; run sketchflow `));
  assert.deepEqual(snapshot(dir), was);
});

test("cli.md#B12 a flow whose SVG was never written: --check names it as missing, exits 1, and creates nothing", () => {
  const dir = copy("request", tmp(), true);
  const r = cli([path.join(dir, "request.flow.yaml"), "--check"]);
  assert.equal(r.code, 1);
  assert.match(r.err, /request\.svg is missing/);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["request.excalidraw", "request.flow.yaml"]);
});

test("cli.md#B13 an SVG whose numbers differ by under a pixel is current; one 3 px off is out of date", () => {
  const nudge = (by) => {
    const dir = copy("request"), svg = path.join(dir, "request.svg");
    // The note's place: a translate the platform's text measurement moves.
    const s = fs.readFileSync(svg, "utf8");
    const m = [...s.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\)"/g)].find((x) => +x[1] >= 10);
    assert.ok(m, "no translate to nudge");
    fs.writeFileSync(svg, s.replace(m[0], `<g transform="translate(${(+m[1] + by).toFixed(1)} ${m[2]})"`));
    return cli([path.join(dir, "request.flow.yaml"), "--check", "--formats", "svg"]);
  };
  assert.equal(nudge(0.4).code, 0, "0.4 px off is not current");
  const off = nudge(3);
  assert.equal(off.code, 1);
  assert.match(off.err, /request\.svg is out of date/);
});

test("cli.md#B14 --check on a flow whose formats include mp4, webm and gif passes without ffmpeg or gifski", () => {
  const dir = copy("deploy"), bin = fs.mkdtempSync(path.join(tmp(), "bin-"));
  assert.match(fs.readFileSync(path.join(dir, "deploy.flow.yaml"), "utf8"), /formats: \[svg, html, mp4, webm, gif\]/);
  const r = cli([path.join(dir, "deploy.flow.yaml"), "--check"], { env: { ...process.env, PATH: bin } });
  assert.equal(r.code, 0, r.err);
});

test("docs.md#B1 a new npm project installs sketchflow from its git repository, and it runs", () => {
  const proj = tmp();
  fs.writeFileSync(path.join(proj, "package.json"), JSON.stringify({ name: "uses-sketchflow", version: "1.0.0", private: true }));
  const npm = (args) => spawnSync("npm", args, { cwd: proj, encoding: "utf8", timeout: 300_000 });
  const i = npm(["install", "--no-audit", "--no-fund", "--save-dev", `git+file://${root}#HEAD`]);
  assert.equal(i.status, 0, i.stderr);
  const want = JSON.parse(execFileSync("git", ["show", "HEAD:package.json"], { cwd: root, encoding: "utf8" })).version;
  const v = spawnSync(path.join(proj, "node_modules/.bin/sketchflow"), ["--version"], { encoding: "utf8" });
  assert.equal(v.stdout.trim(), `sketchflow ${want}`);
  copy("request", path.join(proj, "docs"), true);
  const r = spawnSync(path.join(proj, "node_modules/.bin/sketchflow"), ["docs/request.flow.yaml", "--formats", "svg"], { cwd: proj, encoding: "utf8", timeout: 120_000 });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(proj, "docs/request.svg")));
});

test("docs.md#B2 action.yml declares flows, check (default true) and formats, and runs bin/action.js with each", () => {
  const a = YAML.parse(fs.readFileSync(path.join(root, "action.yml"), "utf8"));
  assert.deepEqual(Object.keys(a.inputs).sort(), ["check", "flows", "formats"]);
  assert.equal(a.inputs.check.default, "true");
  assert.equal(a.runs.using, "composite");
  const step = a.runs.steps.find((s) => /bin\/action\.js/.test(s.run ?? ""));
  assert.ok(step, "no step runs bin/action.js");
  for (const k of ["flows", "check", "formats"]) assert.equal(step.env[`SKETCHFLOW_${k.toUpperCase()}`], `\${{ inputs.${k} }}`);
  assert.ok(fs.existsSync(path.join(root, "bin/action.js")));
});

// A scratch repository holding examples, committed, and the Action's
// script run in it with the given inputs.
function repo(layout) {
  const dir = tmp();
  for (const [into, name, bare] of layout) copy(name, path.join(dir, into), bare);
  const git = (...args) => execFileSync("git", ["-c", "user.name=check", "-c", "user.email=check@example.invalid", ...args], { cwd: dir, stdio: "ignore" });
  git("init", "-q"); git("add", "-A"); git("commit", "-q", "-m", "flows");
  return dir;
}
const action = (dir, env) => spawnSync(process.execPath, [path.join(root, "bin/action.js")],
  { cwd: dir, encoding: "utf8", timeout: 300_000, env: { ...process.env, ...env } });

test("docs.md#B3 with check, the Action passes on current flows, and after a caption changes fails naming the SVG and HTML", () => {
  const dir = repo([["docs/request", "request"]]);
  const ok = action(dir, {});
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /docs\/request\/request\.flow\.yaml: current/);
  recaption(path.join(dir, "docs/request/request.flow.yaml"));
  const was = snapshot(path.join(dir, "docs/request"));
  const bad = action(dir, { SKETCHFLOW_CHECK: "true" });
  assert.equal(bad.status, 1);
  for (const ext of ["svg", "html"]) assert.match(bad.stdout, new RegExp(`::error file=docs/request/request\\.${ext}::docs/request/request\\.${ext} is out of date`));
  assert.deepEqual(snapshot(path.join(dir, "docs/request")), was);
});

test("docs.md#B4 with check: false, the Action renders every flow its pathspecs match, nested too, in the formats given", () => {
  const dir = repo([["a", "request", true], ["a/b/c", "pipeline", true]]);
  const r = action(dir, { SKETCHFLOW_CHECK: "false", SKETCHFLOW_FLOWS: "a", SKETCHFLOW_FORMATS: "svg" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(fs.existsSync(path.join(dir, "a/request.svg")) && fs.existsSync(path.join(dir, "a/b/c/pipeline.svg")));
  assert.ok(!fs.existsSync(path.join(dir, "a/request.html")), "wrote html though formats is svg");
});

test("docs.md#B5 pathspecs that match no flow file fail, naming them", () => {
  const dir = repo([["docs", "request"]]);
  const r = action(dir, { SKETCHFLOW_FLOWS: "nowhere elsewhere" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no flow files .* match nowhere elsewhere/);
});

test("docs.md#B6 every example has a current SVG and HTML, and the gallery shows each one's SVG and links its flow", () => {
  const names = fs.readdirSync(EX).filter((n) => fs.statSync(path.join(EX, n)).isDirectory());
  assert.ok(names.length >= 3, `${names}`);
  const r = cli([...names.map((n) => path.join(EX, n, `${n}.flow.yaml`)), "--check"]);
  assert.equal(r.code, 0, r.err);
  const page = fs.readFileSync(path.join(EX, "README.md"), "utf8");
  for (const n of names) {
    assert.ok(page.includes(`](${n}/${n}.svg)`), `the gallery does not show ${n}.svg`);
    assert.ok(page.includes(`](${n}/${n}.flow.yaml)`), `the gallery does not link ${n}.flow.yaml`);
  }
});

test("docs.md#B7 every flow in the 1.0 corpus renders", () => {
  const corpus = path.join(root, "test/corpus/1.0");
  const flows = fs.readdirSync(corpus).filter((f) => f.endsWith(".flow.yaml"));
  assert.ok(flows.length >= 4, `${flows}`);
  const out = tmp();
  const r = cli([...flows.map((f) => path.join(corpus, f)), "--formats", "svg", "--out", out]);
  assert.equal(r.code, 0, r.err);
  assert.equal(fs.readdirSync(out).filter((f) => f.endsWith(".svg")).length, flows.length);
});
