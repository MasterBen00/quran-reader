# Quran & Hadith

An offline reader for all 114 surahs of the Quran in Arabic with Bengali and English translations. Browse by surah or juz, look up verses, save bookmarks, and continue from your last position. The Hadith library includes Arabic editions of the Six Books and a separate trilingual selection from HadeethEnc.

Choose **Memorise** above a surah to hide the Arabic text. Tap a verse or use **Next word** to reveal it word by word, or show the whole verse, then mark it as memorised. Browsers without the CSS Custom Highlight API show whole verses only. Marks stay in this browser and are included in the reading backup.

## Run locally

Use Node.js 22.18 or newer. Content verification scripts use Python 3.

```sh
npm ci
npm run dev
```

Test downloads and offline navigation using the production build. The service worker is generated as part of that build.

```sh
npm run build
npm run preview -- --ip 127.0.0.1 --port 8793
```

Open http://127.0.0.1:8793. Select **Download Quran** or save a Hadith collection. After the download completes, disconnect the browser and reload a direct verse or Hadith link. Find and manage offline downloads under **Saved**. Browser storage holds downloads, bookmarks, and the last reading positions.

## Cloudflare Workers Free

The production reader is available at [quran.baniamin.com](https://quran.baniamin.com/).

Cloudflare Workers Builds watches `MasterBen00/quran-reader` on `master`. Each push runs `npm run build` and then `npx wrangler deploy`. Preview builds are disabled.

The included Wrangler config serves Nuxt's static export. Text and search run from static assets and browser storage. The app requires no database or secret. If a later feature needs D1, the design calls for an isolated schema in the existing Bookshelf database.

```sh
npm run deploy:check
npm run deploy
```

## Data and checks

```sh
npm run typecheck
npm test
python scripts/test_import_quran.py
python scripts/import-hadith.py --check
```

- [Quran import and verification](scripts/import-quran.md)
- [Hadith sources, licenses and edition links](public/content/hadith/SOURCES.md)
- [Reader design](docs/superpowers/specs/2026-12-01-quran-reader-design.md)

Quran translations and notes are supplied by QuranEnc. Arabic Quran text comes from Tanzil. Audio streams online from MP3 Quran. English and Bengali full-book Hadith translations are linked by edition, while the HadeethEnc selection can be read in the app. The Arabic Tirmidhi source has eight empty entries listed in the Hadith source notes.

## Licence

The code is open source under the [MIT licence](LICENSE). The Quran and hadith texts, translations and audio are not part of this licence and keep the terms of their sources.
