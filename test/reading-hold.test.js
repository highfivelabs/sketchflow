import assert from 'node:assert/strict';
import test from 'node:test';
import { timeline } from '../src/timeline.js';

const scene = {
  find: (id) => ({ id, x: id === 'a' ? 20 : 180, y: 20, width: 40, height: 40 }),
  arrowBetween: () => undefined,
};
const run = (flow) => timeline(flow, scene, [0, 0], [300, 150]);
const epsilon = 1e-9;

test('steps.md#B52 the finished step holds even when a start note outlasts a flow', () => {
  const { steps: [s, next] } = run({ typing: 0, writing: 2, steps: [
    { caption: 'Go.', flows: [{ path: ['a', 'b'] }], write: [{ text: 'Done.', at: 'a', when: 'start' }] },
    { caption: 'Next.' },
  ] });
  const finished = Math.max(s.notes[0].t1, s.flows[0].t1);
  assert.ok(s.notes[0].t1 > s.flows[0].t1);
  assert.ok(next.start - finished >= 2.5 - epsilon);
});

test('steps.md#B53 the final hold budgets time for the whole caption and note', () => {
  const caption = 'One two three four five six seven eight nine ten eleven twelve';
  const text = 'Read the note too.';
  const { steps, total } = run({ typing: 10, steps: [
    { caption: 'Start.' },
    { caption, seconds: 1, write: [{ text, at: [20, 20], when: 'start' }] },
  ] });
  const s = steps.at(-1);
  const finished = Math.max(s.start + caption.length / 10, s.notes[0].t1);
  assert.ok(total - finished >= 4 - epsilon);
  assert.equal(total, s.end);
});
