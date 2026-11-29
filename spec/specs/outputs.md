---
title: The other formats
kind: feature
---
# The other formats

The HTML player, MP4, WebM and GIF are all made from the animated SVG, so
they show exactly what it shows. Behaviors are at L3 (`PROGRESSIVE.md`).

## Rules
- **R1.** `html` is a page holding the SVG with controls on its own clock.
  It plays from the page's load. Play and pause are a button and the space
  bar. The previous and next step are buttons and the arrow keys, wrapping
  round at the ends; each goes to the step's start and pauses. A scrubber
  sets the time and pauses, and a readout names the step. The keys work
  wherever the focus is. The page's title is the flow's `title`.
- **R2.** `mp4` (H.264), `webm` (VP9) and `gif` are frames of the SVG, each
  taken by pausing it and setting its time, at the flow's `fps` (12). Each
  lasts the loop. The GIF plays at `gif.fps` (8), faster or slower than
  `fps`, and loops forever. A frame shows the SVG at its moment.
- **R3.** MP4 and WebM need ffmpeg on the PATH. The SVG and HTML need only
  Chrome. A flow asking for a format whose tool is missing fails before
  Chrome opens, with one line naming the tool, and writes nothing.
- **R4.** GIFs are encoded by gifski when it is on the PATH, else by
  ffmpeg's palettegen and paletteuse; `--gif-encoder` chooses one. A GIF
  needs only its encoder.
- **R5.** `mp4.width` and `webm.width` (1600) and `gif.width` (1100) are
  each output's exact width; the height keeps the diagram's shape. Frames
  are drawn from the vector SVG at the widest width asked for and only
  ever scaled down, so a diagram narrower than its output stays sharp
  (builder, 2026-11-28).

## Behaviors
- **B1.** (R1, L3, confirmed) The HTML page holds the flow's SVG as it is, plays it from the page's load, and has the flow's `title`, escaped, as its title
- **B2.** (R1, L3, confirmed) The play button and the space bar pause and resume, wherever the focus is; paused, the time stands still
- **B3.** (R1, L3, confirmed) Next and previous, by button or arrow key, go to a step's start and pause; next from the last step goes to the first, and previous from the first to the last
- **B4.** (R1, L3, confirmed) The arrow keys go to the next and previous step even when the scrubber has the focus
- **B5.** (R1, L3, confirmed) The scrubber follows the time while playing; moving it sets the time and pauses, and the readout names the step (`2 / 2`)
- **B6.** (R2, R5, L3, confirmed) The MP4 is H.264 and the WebM VP9, both yuv420p, at 12 frames a second by default, as long as the loop, 1600 wide by default, the diagram's shape
- **B7.** (R2, R5, L3, confirmed) `fps`, `mp4.width` and `webm.width` set the videos' frame rate and width
- **B8.** (R2, R4, R5, L3, confirmed) The GIF is 1100 wide at 8 frames a second by default, or `gif.width` and `gif.fps`; it lasts the loop with either encoder, also when `gif.fps` is above `fps`; and it loops forever
- **B9.** (R2, L3, confirmed) A frame of the MP4, the WebM and the GIF matches the SVG at the frame's moment, and not the SVG a quarter second later
- **B10.** (R3, L3, confirmed) The SVG and HTML render with neither ffmpeg nor gifski on the PATH
- **B11.** (R3, L3, confirmed) Without ffmpeg, a flow asking for mp4 or webm fails before Chrome opens, with the one line "mp4 and webm need ffmpeg on the PATH", and writes nothing
- **B12.** (R3, R4, L3, confirmed) A GIF is made by gifski when it is on the PATH, else by ffmpeg; either alone suffices; with neither, the flow fails at once with "gif needs gifski or ffmpeg on the PATH" and writes nothing
- **B13.** (R4, L3, confirmed) `--gif-encoder ffmpeg` uses ffmpeg even with gifski on the PATH; `--gif-encoder gifski` without gifski fails at once with "--gif-encoder gifski needs gifski on the PATH"
- **B14.** (R5, L3, confirmed) A frame is drawn at its output's width from the SVG: an MP4 wider than the diagram matches the SVG drawn at that width, not a smaller picture scaled up

## Assumptions
- **A1.** Video quality settings (ffmpeg's crf and preset, gifski's quality) are look, not contract: B9 holds frames to matching the SVG, not to exact bytes.

## Open questions
- None.
