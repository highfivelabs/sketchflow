# Examples

Each example is an Excalidraw diagram, a flow file, and what sketchflow
makes from them. Open an SVG to watch it loop, or the HTML for the player
(play and pause, ← and → for the steps, a scrubber). CI keeps every
example's SVG and HTML current with `sketchflow --check`.

| Example | Shows |
| --- | --- |
| [deploy](deploy/deploy.flow.yaml) | A merge reaching a running app: zoom, focus, flows, badges and notes, draw-in, every format (SVG, HTML, MP4, WebM, GIF) |
| [request](request/request.flow.yaml) | A request and its answer: labels, return tokens in another colour, a badge, a note, focus on two shapes |
| [pipeline](pipeline/pipeline.flow.yaml) | A change on its way to production: a path through three shapes, a hop with no arrow routed by `via`, notes kept to the end, a title |

## deploy

![The deploy flow](deploy/deploy.svg)

[Player](deploy/deploy.html) · [flow](deploy/deploy.flow.yaml) · [diagram](deploy/deploy.excalidraw) · [MP4](deploy/deploy.mp4) · [WebM](deploy/deploy.webm) · [GIF](deploy/deploy.gif)

## request

![The request flow](request/request.svg)

[Player](request/request.html) · [flow](request/request.flow.yaml) · [diagram](request/request.excalidraw)

## pipeline

![The pipeline flow](pipeline/pipeline.svg)

[Player](pipeline/pipeline.html) · [flow](pipeline/pipeline.flow.yaml) · [diagram](pipeline/pipeline.excalidraw)

## Making your own

Draw the diagram in Excalidraw and save the `.excalidraw` file. Write a
`<name>.flow.yaml` beside it (the keys are in the [README](../README.md)),
then run `npx sketchflow <name>.flow.yaml`. Name shapes by their label, or
by element id where two share a label.
