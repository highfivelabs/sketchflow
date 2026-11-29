---
title: Using sketchflow in docs
kind: feature
---
# Using sketchflow in docs

How a repository puts sketchflow to work: installed from GitHub, run in CI
by the Action, kept honest by `--check`, and promised to keep working
across 1.x. Behaviors are at L4 (`PROGRESSIVE.md`).

## Rules
- **R1.** sketchflow is installed from its GitHub repository:
  `npm i -D github:highfivelabs/sketchflow#v1.0.0`, or run once with
  `npx github:highfivelabs/sketchflow`. That gives a working `sketchflow`
  command. It is not on the npm registry (builder, 2026-11-28; HFL-901).
- **R2.** The Action (`uses: highfivelabs/sketchflow@v1.0.0`, or a later
  tag) runs in the repository it is used in. `flows` names the flow files
  as git pathspecs
  (default: every `*.flow.yaml` and `*.flow.yml` git tracks). With `check`
  (the default), it fails when any flow's SVG or HTML is missing or out
  of date (`cli.md` R10), naming each file as an error annotation, and it
  writes nothing. With `check: false`, it renders each flow, in `formats`
  when given. Pathspecs that match no flow file fail.
- **R3.** `examples/` is a gallery. Each example is a folder holding a
  diagram, a flow and its outputs, and `examples/README.md` shows each
  one's SVG. CI keeps every example current with `--check`.
- **R4.** 1.0 freezes the flow format and the CLI (`project.md`,
  Stability). Within 1.x, every flow file that worked keeps working, and
  new keys are optional. The CLI's options, output and exit codes
  (`cli.md`) stay. The flows in `test/corpus/1.0/` hold the format to
  this, and they are frozen. The look stays fluid, and the outputs stay
  settling.

## Behaviors
- **B1.** (R1, L4, confirmed) A new npm project installs sketchflow from its git repository; `npx sketchflow --version` prints the repository's version, and it renders a flow
- **B2.** (R2, L4, confirmed) `action.yml` declares the inputs `flows`, `check` (default `true`) and `formats`, and runs `bin/action.js` with each of them
- **B3.** (R2, L4, confirmed) With `check`, the Action passes on a repository whose flows are current, and after a caption changes it fails with an error annotation naming the flow's SVG and HTML, leaving them as they were
- **B4.** (R2, L4, confirmed) With `check: false`, the Action renders every flow its pathspecs match, in nested folders too, in the `formats` given
- **B5.** (R2, L4, confirmed) Pathspecs that match no flow file fail, naming the pathspecs
- **B6.** (R3, L4, confirmed) Every example in `examples/` has a current SVG and HTML, and `examples/README.md` shows each example's SVG and links its flow
- **B7.** (R4, L4, confirmed) Every flow in the 1.0 corpus renders

## Assumptions
- **A1.** GitHub's runners have Node 20 or later and Google Chrome, so the Action installs neither. A repository that renders MP4, WebM or GIF with `check: false` installs ffmpeg first.

## Open questions
- None.
