import type { Bookmark, HadithPosition, QuranPosition, Settings } from '../composables/useReadingState'
import { hadithPath } from './hadith'
import { isVerseId } from './memorise'

export interface ReadingBackup {
  version: 1
  bookmarks: Bookmark[]
  settings: Settings
  quran?: QuranPosition
  hadith?: HadithPosition
  memorised?: string[]
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function label(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 500
}

function segment(value: unknown): value is string {
  return typeof value === 'string' && /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,127}$/u.test(value)
}

function invalid(): never {
  throw new Error('Invalid reading backup')
}

export function parseReadingBackup(text: string): ReadingBackup {
  const file: unknown = JSON.parse(text)
  if (!record(file) || file.version !== 1 || !Array.isArray(file.bookmarks) || !record(file.settings)) invalid()
  const { theme, arabicSize, translationSize, showBengali, showEnglish, followAudio } = file.settings
  if ((theme !== 'light' && theme !== 'sepia' && theme !== 'dark') ||
      !integer(arabicSize, 28, 62) || !integer(translationSize, 14, 27) ||
      typeof showBengali !== 'boolean' || typeof showEnglish !== 'boolean' || typeof followAudio !== 'boolean') invalid()

  const result: ReadingBackup = { version: 1, bookmarks: [], settings: { theme, arabicSize, translationSize, showBengali, showEnglish, followAudio } }
  if (file.quran !== undefined) {
    const position = file.quran
    if (!record(position) || !integer(position.surah, 1, 114) || !integer(position.ayah, 1, 286) || !label(position.label)) invalid()
    result.quran = { surah: position.surah, ayah: position.ayah, label: position.label }
  }
  if (file.hadith !== undefined) {
    const position = file.hadith
    if (!record(position) || !segment(position.collection) || !segment(position.book) || !segment(position.hadith) || !label(position.label)) invalid()
    result.hadith = { collection: position.collection, book: position.book, hadith: position.hadith, label: position.label }
  }
  // Backups made before memorisation mode have no list.
  if (file.memorised !== undefined) {
    if (!Array.isArray(file.memorised) || !file.memorised.every(isVerseId)) invalid()
    result.memorised = [...new Set(file.memorised)]
  }
  for (const mark of file.bookmarks) {
    if (!record(mark) || !label(mark.label) || (mark.detail !== undefined && !label(mark.detail)) || typeof mark.path !== 'string') invalid()
    if (mark.kind === 'quran') {
      const reference = /^\/quran\/([1-9]\d{0,2})#ayah-([1-9]\d{0,2})$/.exec(mark.path)
      if (!reference || !integer(Number(reference[1]), 1, 114) || !integer(Number(reference[2]), 1, 286) ||
          mark.id !== reference[1] + ':' + reference[2]) invalid()
    } else if (mark.kind === 'hadith') {
      const reference = /^\/hadith\/([^/]+)\/([^/#]+)#hadith-(.+)$/.exec(mark.path)
      if (!reference || mark.id !== mark.path) invalid()
      const [collection, book, hadith] = reference.slice(1).map(decodeURIComponent)
      if (!segment(collection) || !segment(book) || !segment(hadith) || mark.path !== hadithPath(collection, book, hadith)) invalid()
    } else invalid()
    result.bookmarks.push({ kind: mark.kind, id: mark.id as string, path: mark.path, label: mark.label, detail: mark.detail })
  }
  return result
}
