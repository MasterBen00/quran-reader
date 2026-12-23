// Offsets into the stored verse where each word ends. The text is only measured, never changed.
// Pause marks stand apart in the Tanzil text, so they are revealed with the word before them.
export function wordEnds(text: string): number[] {
  const ends: number[] = [];
  for (const match of text.matchAll(/\S+/gu)) {
    const end = match.index + match[0].length;
    if (ends.length && !/\p{L}/u.test(match[0])) ends[ends.length - 1] = end;
    else ends.push(end);
  }
  if (ends.length) ends[ends.length - 1] = text.length;
  return ends;
}

const versePattern = /^([1-9]\d{0,2}):([1-9]\d{0,2})$/;

export function isVerseId(value: unknown): value is string {
  const match = typeof value === "string" ? versePattern.exec(value) : null;
  return !!match && Number(match[1]) <= 114 && Number(match[2]) <= 286;
}

export function cleanVerseIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter(isVerseId))] : [];
}
