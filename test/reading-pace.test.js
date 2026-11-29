import assert from 'node:assert/strict';
import test from 'node:test';
import { timeline } from '../src/timeline.js';

test('steps.md#B54 a finished caption holds for the slower reading pace', () => {
  const captions = ['Okay.', Array(18).fill('word').join(' ')];
  const { steps } = timeline({ typing: 10, steps: captions.map((caption) => ({ caption })) }, {}, [0, 0], [300, 150]);
  const holds = steps.map((s) => s.end - (s.start + s.caption.length / 10));
  assert.ok(holds[0] >= 2.8 - 1e-9 && holds[1] >= 6 - 1e-9, `holds: ${holds.join(', ')}`);
});
