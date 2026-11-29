#!/usr/bin/env node
// What action.yml runs (spec/specs/docs.md R2), in the repository being
// checked: every flow file its pathspecs match in git, rendered, or checked
// against the SVG and HTML on disk. Inputs come as environment variables.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { render } from "../src/index.js";

const specs = (process.env.SKETCHFLOW_FLOWS || "*.flow.yaml *.flow.yml").split(/\s+/).filter(Boolean);
const check = (process.env.SKETCHFLOW_CHECK || "true").trim() !== "false";
const formats = (process.env.SKETCHFLOW_FORMATS || "").split(",").map((s) => s.trim()).filter(Boolean);

const flows = execFileSync("git", ["ls-files", "-z", "--", ...specs], { encoding: "utf8" })
  .split("\0").filter((f) => /\.flow\.ya?ml$/.test(f));
if (!flows.length) {
  console.error(`::error::sketchflow: no flow files (*.flow.yaml) match ${specs.join(" ")}`);
  process.exit(1);
}

let failed = 0;
for (const f of flows) {
  try {
    const { files, stale } = await render(f, { check, ...(formats.length && !check ? { formats } : {}) });
    for (const out of files) console.log(path.relative(process.cwd(), out));
    for (const s of stale) {
      const rel = path.relative(process.cwd(), s.file);
      console.log(`::error file=${rel}::${rel} is ${s.why}; run sketchflow ${f}`);
    }
    if (stale.length) failed++;
    else if (check) console.log(`${f}: current`);
  } catch (e) {
    console.log(`::error file=${f}::${e.message.split("\n")[0]}`);
    failed++;
  }
}
if (failed) {
  console.error(`sketchflow: ${failed} of ${flows.length} flows ${check ? "are out of date or failed" : "failed"}`);
  process.exit(1);
}
