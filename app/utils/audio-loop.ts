export interface Cue { ayah: number; start_time: number; end_time: number }
export interface VerseLoop { first: number; last: number; start: number; end: number }
export const maxLoopVerses = 10;

export function verseLoop(cues: Cue[], first: number, last: number, verseCount: number): VerseLoop | undefined {
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last > verseCount ||
      last < first || last - first >= maxLoopVerses) return;
  const byAyah = new Map(cues.map(cue => [cue.ayah, cue]));
  const start = byAyah.get(first);
  let previous: Cue | undefined;
  for (let ayah = first; ayah <= last; ayah++) {
    const cue = byAyah.get(ayah);
    if (!cue || (previous && cue.start_time <= previous.start_time)) return;
    previous = cue;
  }
  if (!start || !previous) return;
  const nextStart = byAyah.get(last + 1)?.start_time;
  const end = nextStart !== undefined && nextStart > previous.start_time ? Math.min(previous.end_time, nextStart) : previous.end_time;
  return { first, last, start: start.start_time / 1000, end: end / 1000 };
}

export function loopBoundary(loop: VerseLoop, duration: number): number | undefined {
  const end = Number.isFinite(duration) ? Math.min(loop.end, duration) : loop.end;
  return end > loop.start ? end : undefined;
}
