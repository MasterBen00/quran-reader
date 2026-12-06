import assert from 'node:assert/strict';
import test from 'node:test';
import * as audio from '../app/utils/audio-loop.ts';

const cues = [
  { ayah: 1, start_time: 1200, end_time: 3500 },
  { ayah: 2, start_time: 3600, end_time: 7250 },
  { ayah: 3, start_time: 7250, end_time: 10500 },
];

test('single-ayah and inclusive range loops use the selected cue boundaries', () => {
  assert.deepEqual(audio.verseLoop(cues, 2, 2, 3), { first: 2, last: 2, start: 3.6, end: 7.25 });
  assert.deepEqual(audio.verseLoop(cues, 2, 3, 3), { first: 2, last: 3, start: 3.6, end: 10.5 });
});

test('ranges with missing cues, invalid ordering or more than ten ayahs are unavailable', () => {
  assert.equal(audio.verseLoop(cues.filter(cue => cue.ayah !== 2), 1, 3, 3), undefined);
  assert.equal(audio.verseLoop(cues, 3, 2, 3), undefined);
  assert.equal(audio.verseLoop(cues, 1, 11, 90), undefined);
});

test('the final ayah loops even when playback reaches the file end before its cue ends', () => {
  const loop = audio.verseLoop(cues, 3, 3, 3);
  assert.equal(audio.loopBoundary(loop, 10.2), 10.2);
  assert.equal(audio.loopBoundary(loop, NaN), 10.5);
  assert.equal(audio.loopBoundary(loop, 7.25), undefined);
});
