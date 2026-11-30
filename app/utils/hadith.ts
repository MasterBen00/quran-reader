import { foldSearch, type HadithRecord } from './content.ts';

export function hadithPath(collection: string, book: string, hadith?: string) {
  const path = `/hadith/${encodeURIComponent(collection)}/${encodeURIComponent(book)}`;
  return hadith ? `${path}#hadith-${encodeURIComponent(hadith)}` : path;
}

function normalizeNumerals(value: string) {
  return value.replace(/[০-৯٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    const zero = code >= 0x09e6 ? 0x09e6 : code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - zero);
  });
}

export function createHadithMatcher(query: string) {
  const input = normalizeNumerals(query.trim());
  const number = /^(?:hadith\s+)?#?\s*(\d[\d.a-z]*|u\d+)$/i.exec(input)?.[1]?.toLowerCase();
  const terms = foldSearch(input).split(' ').filter(Boolean);

  return (hadith: HadithRecord) => {
    if (number) {
      const source = hadith.sourceNumbers;
      const variants = [hadith.number, hadith.id, source?.abd_al_baqi, ...(source?.printed ?? [])];
      return variants.some((value) => value !== undefined && normalizeNumerals(String(value)).trim().toLowerCase() === number);
    }

    const haystack = foldSearch(normalizeNumerals([
      hadith.title, hadith.titleAr, hadith.titleBn, hadith.ar, hadith.en, hadith.bn,
      hadith.reference, hadith.referenceAr, hadith.referenceBn,
    ].filter(Boolean).join(' ')));
    return terms.every((term) => haystack.includes(term));
  };
}
