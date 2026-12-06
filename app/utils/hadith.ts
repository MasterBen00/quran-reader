import { foldSearch, normalizeNumerals, type HadithRecord } from './content.ts';

export function hadithPath(collection: string, book: string, hadith?: string) {
  const path = `/hadith/${encodeURIComponent(collection)}/${encodeURIComponent(book)}`;
  return hadith ? `${path}#hadith-${encodeURIComponent(hadith)}` : path;
}

export function createHadithMatcher(query: string) {
  const input = normalizeNumerals(query.trim());
  const number = /^(?:hadith\s+)?#?\s*(\d[\d.a-z]*|u\d+)$/i.exec(input)?.[1]?.toLowerCase();
  const terms = foldSearch(query).split(' ').filter(Boolean);

  return (hadith: HadithRecord) => {
    if (number) {
      const source = hadith.sourceNumbers;
      const variants = [hadith.number, hadith.id, source?.abd_al_baqi, ...(source?.printed ?? [])];
      return variants.some((value) => value !== undefined && normalizeNumerals(String(value)).trim().toLowerCase() === number);
    }

    const haystack = foldSearch([
      hadith.title, hadith.titleAr, hadith.titleBn, hadith.ar, hadith.en, hadith.bn,
      hadith.reference, hadith.referenceAr, hadith.referenceBn,
    ].filter(Boolean).join(' '));
    return terms.every((term) => haystack.includes(term));
  };
}
