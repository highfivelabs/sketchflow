# sketchflow

**Status: 1.0.** The flow format and the command line are stable: within
1.x, a flow file that works keeps working. See [CHANGELOG.md](CHANGELOG.md).

Step-by-step animated flows over the Excalidraw diagrams you already have.
Write a short YAML file that says what happens, step by step: a caption,
the hops a message takes between boxes, where the camera zooms, and notes
that type themselves out. sketchflow compiles it into **one animated SVG**,
and makes everything else from that SVG:

| Output | For |
| --- | --- |
| `svg` | READMEs and docs: plays in an `<img>`, vector, small, real text |
| `html` | reading at your own pace: play, pause, step back and forth, scrub |
| `mp4` | Slack, chat, slides (H.264, ffmpeg) |
| `webm` | the web's `<video>`, smaller than mp4 (VP9, ffmpeg) |
| `gif` | anywhere else an image goes (gifski when installed, else ffmpeg) |

![A developer merges; CI builds and pushes app:3f9a2c1d; the deploy agent finds the tag and rolls the app out by digest](examples/deploy/deploy.svg)

More in the [examples gallery](examples/README.md).

The diagram is never redrawn. sketchflow reads your `.excalidraw` file for
where every box and arrow is, exports it with Excalidraw's own exporter,
and lays the animation over it, so a flow follows its diagram when the
layout changes.

## Quick start

sketchflow is installed from GitHub, pinned to a release tag:

```sh
npm install --save-dev github:highfivelabs/sketchflow#v1.0.0
npx sketchflow docs/deploy.flow.yaml --formats svg,html,mp4,webm,gif
```

Or run it once without installing:
`npx github:highfivelabs/sketchflow#v1.0.0 docs/deploy.flow.yaml`.

It needs Node 20+, Chrome or Chromium (an installed Google Chrome, or
`--chrome <path>`, or `SKETCHFLOW_CHROME`), and ffmpeg for `mp4` and
`webm`. A `gif` needs [gifski](https://gif.ski) or ffmpeg: when gifski is
on the PATH, GIFs are encoded with it (better colour across frames);
otherwise with ffmpeg's `palettegen`/`paletteuse`. `--gif-encoder
gifski|ffmpeg` picks one. A flow asking for a format whose tool is missing
fails at once, naming the tool, and writes nothing.

```
sketchflow <flow.yaml>... [--formats svg,html,mp4,webm,gif] [--out <dir>]
           [--chrome <path>] [--gif-encoder gifski|ffmpeg] [--check]
sketchflow --version | --help
```

It prints the path of each file it writes. A flow that fails is reported
as `<flow>: <what went wrong>`, the other flows still render, and the exit
code is 1 (2 for a usage error). `SKETCHFLOW_DEBUG=1` also shows the
browser's own messages. The same flow gives the same SVG byte for byte, so
rebuilding docs in CI changes nothing unless the flow or diagram did.

`--check` writes nothing. It fails (exit 1) when a flow's SVG or HTML is
missing or no longer matches the flow and diagram, naming each file. Text
measures a fraction of a pixel differently on macOS and Linux, so it
allows numbers to differ by up to 1.5 (0.005 under 2). Any word or mark
that changed, or anything that moved further, counts as out of date.

## In CI

The Action renders a repository's flows, or (by default) checks that
their SVG and HTML are current, so docs never show an old flow:

```yaml
- uses: actions/checkout@v4
- uses: highfivelabs/sketchflow@v1.0.0
  with:
    flows: docs          # git pathspecs; default: every *.flow.yaml
    # check: false       # render and write instead (then commit the outputs)
```

A stale or missing file fails the job, with an error annotation on the file.
GitHub's runners have Node and Chrome. Rendering MP4, WebM or GIF with
`check: false` needs ffmpeg installed first.

## A flow

```yaml
scene: deploy.excalidraw          # the diagram, relative to this file
title: "Merge to running: a new image, followed by its digest"
formats: [svg, html, mp4, webm, gif]  # default svg, html
draw: true                        # optional: draw the diagram in first
steps:
  - caption: A developer merges a pull request that changes the app.
    focus: [developer]            # lit; everything else is dimmed
  - zoom: [g-forge]               # the camera fits these shapes; `all` zooms out
    caption: CI builds the image and tags it with the commit.
    flows:
      - {path: [developer, ci], label: "push main@3f9a2c1d"}
    write:
      - {at: ci, side: bottom, text: "docker build -t app:3f9a2c1d ."}
  - caption: CI pushes the image. The registry stores it by its digest.
    flows:
      - {path: [ci, registry], label: "app:3f9a2c1d"}
    badges:
      - {at: registry, text: "sha256:9b1c…"}
```

Shapes are named by their **label** (the text in them, or its first line,
any case) or by their Excalidraw **element id**.

The whole flow is checked before anything is rendered. A key sketchflow
does not know, a value of the wrong kind or a name no shape has is an
error that says where it is: `step 2, flow 1: no shape "registy"`.

### Everything a step can say

| Key | Meaning |
| --- | --- |
| `caption` | What happens, a sentence or two. Types itself out in the caption bar. |
| `zoom` | Shapes (or `all`) the camera fits, easing there over 0.9 s. It stays until a later step moves it. `zoomPad` (default 50) is the room around them. The view keeps the diagram's shape and never shows past its edges. |
| `focus` | Shapes to light and ring; the rest dims. Default: every shape a flow, badge or note names. A step that names no shape dims nothing. |
| `flows` | Tokens, one after another. `path` is two or more shapes; `label` rides with the token; `color` (default red). A hop follows the arrow drawn between its shapes, either way round, or else runs straight. On a path of two shapes, `via: [[x, y], ...]` bends (scene coordinates) route it instead, even where an arrow is drawn. |
| `badges` | Labels that appear once the flows are done: `at` a shape, `text`, `side` (`bottom`, `top`, `left`, `right`). Badges and notes on the same side of a shape stack outward, in order. |
| `write` | Text that types itself out in the diagram's font: `at` a shape (with `side`) or `[x, y]` (the note's top-left corner, scene coordinates), `text` (a newline starts a line), `size` (18), `color` (#1971c2), `when: start` (default after the flows), `keep: true` to stay to the end of the loop. |
| `seconds` | Minimum step length (default 3). Once the camera, flows and text finish, the step holds for at least 2.8 s or one second per three words of caption and new notes, whichever is longer. |

And for the whole flow:

| Key | Meaning |
| --- | --- |
| `scene` | The `.excalidraw` file, relative to the flow. Required. |
| `title` | Shown above the captions, all through the loop. Leave it out when the diagram already has its title drawn in; the caption bar then has no title row. |
| `output` | File name without extension; default the flow's. |
| `formats` | Any of `svg`, `html`, `mp4`, `webm`, `gif`; default `svg`, `html`. `--formats` overrides it. |
| `draw` | `true` (3 s) or seconds: before the first step, and at the start of every loop, the diagram draws itself in, element by element in the scene's order: solid strokes along their length, one line after another, and fills, text and dashed strokes faded in. The camera shows the whole diagram meanwhile (the idea of [excalidraw-animate](https://github.com/dai-shi/excalidraw-animate), done in SMIL on the exported SVG). |
| `typing` | Caption characters a second, default 55; 0 shows it at once. |
| `writing` | Note characters a second, default 28. |
| `fps` | Frames a second grabbed for mp4, webm and gif, default 12. |
| `mp4`, `webm` | `{width}`, default 1600: the exact width. Frames are drawn from the SVG at that size, so a narrower diagram stays sharp. |
| `gif` | `{width, fps}`, default 1100 and 8. `fps` may be above the flow's `fps`; the GIF still lasts the loop. |

## How it works

1. **Export.** Excalidraw's exporter (`@excalidraw/utils`) turns the scene
   into an SVG, in headless Chrome. Excalidraw embeds only the glyphs a
   scene uses, so sketchflow adds an invisible text element carrying the
   flow's own characters first.
2. **Timeline.** The flow becomes a timeline: each step's start and end,
   the camera, each token's path and timing, each badge and note.
3. **Compile.** The timeline is written into the SVG as SMIL animations.
   Every animation spans the whole loop with its own key times, so the
   SVG has one clock: pausing it and setting its time
   (`pauseAnimations`, `setCurrentTime`) shows exactly that moment.
4. **Everything else from the SVG.** The HTML player is the SVG with
   controls on its own clock: play and pause (space), the previous and next
   step (← →), and a scrubber. MP4, WebM and GIF are frames of the SVG, set
   to each frame's time in headless Chrome, drawn at the widest output's
   width, and encoded by ffmpeg (or, for GIF, gifski).

The diagram sits in a clipped group rather than a nested `<svg>`, because
browsers give a nested `<svg>` a clock of its own that the outer one does
not move.

## How it's built

sketchflow is built with the Spectacle method: plain-English specs with
rules and numbered behaviors in [`spec/`](spec/), a check for every
behavior, frozen once confirmed, and levels in
[`PROGRESSIVE.md`](PROGRESSIVE.md). `task check` (or `npm run check`)
runs the checks and the guards. Start at [`spec/README.md`](spec/README.md).

## Limits

- A token follows an arrow's points with straight segments. An Excalidraw
  arrow drawn curved through several points is approximated; draw it with
  sharp corners where the path matters.
- A token follows an arrow only when both its ends are bound to the two
  shapes (dropped on them in Excalidraw). An arrow that merely touches a
  shape is passed over, and the token runs straight.
- Shapes are found by label or id; a label on two shapes is an error,
  so use the element id there.
- `draw` draws Excalidraw's exported strokes in z-order; it does not
  reproduce the hand's stroke order, and dashed strokes fade in rather than
  draw.
- Rendering needs Chrome; MP4 and WebM need ffmpeg, and GIF gifski or
  ffmpeg, which are not bundled.
- SMIL plays in every current browser and in GitHub's markdown. Some chat
  apps do not show SVG images; use the MP4, WebM or GIF there.

## Prior art

[excalidraw-animate](https://github.com/dai-shi/excalidraw-animate) animates
a diagram being drawn, stroke by stroke. [Excalidraw Claymate](https://github.com/dai-shi/excalidraw-claymate)
makes stop-motion GIFs from scenes edited by hand. [D2](https://d2lang.com),
[Motion Canvas](https://motioncanvas.io), [Manim](https://www.manim.community)
and [Remotion](https://www.remotion.dev) animate pictures drawn in their own
terms. sketchflow animates a flow *over* an existing Excalidraw diagram,
from a short script.

## License

Apache-2.0. Copyright 2026 High Five Labs.
