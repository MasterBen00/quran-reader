import type { ReadingBackup } from '../utils/reading-backup'
import { cleanVerseIds } from '../utils/memorise'

export type Paper = "light" | "sepia" | "dark";
export interface Settings {
  theme: Paper;
  arabicSize: number;
  translationSize: number;
  showBengali: boolean;
  showEnglish: boolean;
  followAudio: boolean;
}
export interface QuranPosition { surah: number; ayah: number; label: string }
export interface HadithPosition { collection: string; book: string; hadith: string; label: string }
export type Bookmark = { kind: "quran" | "hadith"; id: string; label: string; path: string; detail?: string };

const defaults: Settings = {
  theme: "light", arabicSize: 42, translationSize: 17,
  showBengali: true, showEnglish: true, followAudio: false,
};

function readLocal<T>(key: string, fallback: T): T {
  if (!import.meta.client) return fallback;
  try {
    const raw = localStorage.getItem("quran-reader:" + key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch { return fallback; }
}

function writeLocal<T>(key: string, value: T) {
  try { localStorage.setItem("quran-reader:" + key, JSON.stringify(value)); }
  catch { /* Reading remains available in private or storage-restricted browsers. */ }
}

export function useReadingState() {
  const settings = useState<Settings>("reading-settings", () => ({
    ...defaults,
    ...(import.meta.client && matchMedia("(prefers-color-scheme: dark)").matches ? { theme: "dark" as const } : {}),
    ...readLocal("settings", {}),
  }));
  const lastQuran = useState<QuranPosition | undefined>("last-quran", () => readLocal("quran", undefined));
  const lastHadith = useState<HadithPosition | undefined>("last-hadith", () => readLocal("hadith", undefined));
  const bookmarks = useState<Bookmark[]>("reader-bookmarks", () => readLocal("bookmarks", []));
  const memorised = useState<string[]>("memorised-verses", () => cleanVerseIds(readLocal("memorised", [])));

  function changeSettings(updates: Partial<Settings>) {
    settings.value = { ...settings.value, ...updates };
    writeLocal("settings", settings.value);
  }

  function setQuranPosition(position: QuranPosition) {
    if (lastQuran.value?.surah === position.surah && lastQuran.value.ayah === position.ayah) return;
    lastQuran.value = position;
    writeLocal("quran", position);
  }

  function setHadithPosition(position: HadithPosition) {
    if (lastHadith.value?.collection === position.collection && lastHadith.value.book === position.book && lastHadith.value.hadith === position.hadith) return;
    lastHadith.value = position;
    writeLocal("hadith", position);
  }

  function isBookmarked(kind: Bookmark["kind"], id: string) {
    return bookmarks.value.some((mark) => mark.kind === kind && mark.id === id);
  }

  function toggleBookmark(mark: Bookmark) {
    bookmarks.value = isBookmarked(mark.kind, mark.id)
      ? bookmarks.value.filter(({ kind, id }) => kind !== mark.kind || id !== mark.id)
      : [mark, ...bookmarks.value];
    writeLocal("bookmarks", bookmarks.value);
  }

  function toggleMemorised(id: string) {
    memorised.value = memorised.value.includes(id)
      ? memorised.value.filter((verse) => verse !== id)
      : [...memorised.value, id];
    writeLocal("memorised", memorised.value);
  }

  function restoreBackup(backup: ReadingBackup) {
    let added = 0;
    const next = new Map(bookmarks.value.map(mark => [mark.kind + ':' + mark.id, mark]));
    for (const mark of backup.bookmarks) {
      const key = mark.kind + ':' + mark.id;
      if (next.has(key)) continue;
      next.set(key, mark);
      added += 1;
    }
    bookmarks.value = [...next.values()];
    writeLocal("bookmarks", bookmarks.value);
    if (backup.memorised?.length) {
      memorised.value = [...new Set([...memorised.value, ...backup.memorised])];
      writeLocal("memorised", memorised.value);
    }
    changeSettings(backup.settings);
    if (backup.quran) setQuranPosition(backup.quran);
    if (backup.hadith) setHadithPosition(backup.hadith);
    return added;
  }

  return { restoreBackup, settings, changeSettings, lastQuran, lastHadith, setQuranPosition, setHadithPosition, bookmarks, isBookmarked, toggleBookmark, memorised, toggleMemorised };
}
