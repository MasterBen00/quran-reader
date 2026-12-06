export interface Source {
  name: string;
  url: string;
  version?: string;
  license?: string;
}
export interface Surah {
  id: number;
  name: string;
  nameAr: string;
  nameBn: string;
  english: string;
  verseCount: number;
  revelation?: string;
}
export interface Juz { number: number; surah: number; ayah: number }
export interface QuranManifest { version?: string; surahs: Surah[]; juz: Juz[]; sources: Source[] }
export interface Verse { id: number; ar: string; bn: string; en: string; bnNotes?: string; enNotes?: string }
export interface QuranSurah { id: number; bismillah?: string; verses: Verse[] }

export interface HadithBook { id: string; title: string; titleAr?: string; titleBn?: string; count: number }
export interface HadithTranslationRelease { version: string; url: string; sha256: string; notice: string }
export interface HadithSource extends Source {
  licenseUrl?: string;
  edition?: string;
  editionUrl?: string;
  editions?: Record<string, HadithTranslationRelease>;
  emptyRecords?: string[];
}
export interface HadithExternalEdition { language: string; name: string; url: string }
export interface HadithCollection {
  id: string;
  title: string;
  titleAr?: string;
  titleBn?: string;
  author?: string;
  description?: string;
  count: number;
  bytes?: number;
  languages: string[];
  books: HadithBook[];
  source: HadithSource;
  downloadable?: boolean;
  externalUrl?: string;
  externalEditions?: HadithExternalEdition[];
}
export interface HadithManifest { version?: string; collections: HadithCollection[] }
export interface HadithRecord {
  id: string;
  number: string;
  title?: string;
  titleAr?: string;
  titleBn?: string;
  ar?: string;
  bn?: string;
  en?: string;
  grade?: string;
  gradeAr?: string;
  gradeBn?: string;
  reference?: string;
  referenceAr?: string;
  referenceBn?: string;
  sourceUrl?: string;
  sourceUrlAr?: string;
  sourceUrlBn?: string;
  notesAr?: string;
  notesBn?: string;
  notesEn?: string;
  benefitsAr?: string;
  benefitsBn?: string;
  benefitsEn?: string;
  wordMeaningsAr?: string;
  sourceId?: string;
  chapter?: { n: number; title: string | null };
  sourceNumbers?: { printed: number[]; sub?: string; abd_al_baqi?: string; unnumbered?: boolean };
  sourceReferences?: Record<string, string | number | boolean | (string | number)[]>;
  printLocations?: { juz: number; page: number }[];
  categoryIds?: string[];
}
export interface HadithChapter { collection: string; book: string; hadiths: HadithRecord[] }

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) {
    throw new Error("This text is unavailable. Reconnect or download it for offline reading.");
  }
  return await response.json() as T;
}

export function getQuranManifest() { return getJson<QuranManifest>("/content/quran/index.json"); }
export function getHadithManifest() { return getJson<HadithManifest>("/content/hadith/index.json"); }

function versioned(path: string, version?: string) {
  return version ? path + "?v=" + encodeURIComponent(version) : path;
}

export function quranFile(manifest: QuranManifest, surah: number) {
  return versioned("/content/quran/surah-" + surah + ".json", manifest.version);
}

export function hadithFile(manifest: HadithManifest, collection: string, book: string) {
  return versioned("/content/hadith/" + encodeURIComponent(collection) + "/" + encodeURIComponent(book) + ".json", manifest.version);
}

export function getQuranSurah(manifest: QuranManifest, surah: number) {
  return getJson<QuranSurah>(quranFile(manifest, surah));
}

export function getHadithChapter(manifest: HadithManifest, collection: string, book: string) {
  return getJson<HadithChapter>(hadithFile(manifest, collection, book));
}

export function quranPack(manifest: QuranManifest) {
  return { id: "quran", urls: manifest.surahs.map((surah) => quranFile(manifest, surah.id)) };
}

export function hadithPack(manifest: HadithManifest, collection: HadithCollection) {
  return { id: "hadith-" + collection.id, urls: collection.books.map((book) => hadithFile(manifest, collection.id, book.id)) };
}

export function plainNotes(text: string) {
  return text.replace(/<\/?b>/gi, "");
}

export function normalizeNumerals(value: string) {
  return value.normalize("NFKC").replace(/[০-৯٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    const zero = code >= 0x09e6 ? 0x09e6 : code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - zero);
  });
}

export function foldSearch(text: string) {
  return normalizeNumerals(text).toLocaleLowerCase()
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, "")
    .replace(/[إأٱآ]/g, "ا")
    .replace(/[‘’'ʻʿ-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseReference(text: string) {
  const normalized = normalizeNumerals(text).trim();
  const match = /^(\d{1,3})\s*[:.]\s*(\d{1,3})$/.exec(normalized);
  return match ? { surah: Number(match[1]), ayah: Number(match[2]) } : undefined;
}
