# HFL-932: may the video-parity check sample the new motion window?

The requested slower reading pace moves the second step's animation later. The frozen `outputs.md#B9` check in `test/l3-outputs.test.js` samples the MP4, WebM, GIF, and SVG at fixed times. At 4.75 seconds the new timeline is holding a completed step rather than moving; the test reports `.mp4 at 4.75: nothing moves (0 pixels)`.

**Question:** May we unfreeze this check long enough to select a frame inside the second step's actual motion window, then refreeze it?

**Builder answer (2026-11-30):** Resolve the CI issue on PR #19. Proceed with the sampling correction described below.

**Recommendation:** Yes. Keep all three formats and the existing pixel similarity and motion thresholds. Derive the second sample from the step timeline and choose a frame boundary common to the tested frame rates, so future reading-hold changes don't invalidate the sample. Verify locally and in CI before marking PR #19 ready.
