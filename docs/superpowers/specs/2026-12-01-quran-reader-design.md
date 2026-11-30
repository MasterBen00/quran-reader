# Quran and Hadith reader

## Purpose

Create a separate portfolio app for reading the entire Quran and browsing Hadith collections in a quiet interface made for long reading sessions. The user chose offline reading as the priority. The app serves Arabic Quran text with Bengali and English translations. It works well on a phone and can be deployed on Cloudflare Workers Free.

## Approaches

The selected approach ships verified text as versioned assets on Cloudflare. Readers can download the Quran and individual Hadith collections for offline use. The site serves the same files for online reading and can update them at a new version without changing the UI. This requires an import and validation step when an edition updates.

An online-first reader could fetch content from source APIs as readers open a chapter. It would have lighter offline storage requirements but depend on upstream service availability during a reading session. The user chose offline reading.

Use Nuxt 4 with Vue 3 and TypeScript. Nuxt 4 is maintained and provides built-in routing, metadata, and static output. The application will be a separate project from Bookshelf. Browser storage holds preferences, bookmarks, and last-read positions by default. Serving text and storing reading state on the reader’s device requires no D1 writes. If server storage is needed, use the existing Bookshelf D1 binding with Quran-specific tables and a separate migration history. No new D1 database is budgeted.

## Quran reader

- Include all 114 surahs and 6,236 numbered ayahs in the Hafs Uthmani edition, with Bengali and English translations aligned to each verse.
- Browse by surah and juz, search names and downloaded text, and jump directly to a reference such as 2:255. Deep links open the exact verse.
- Offer a continuous Arabic reading view and a verse-by-verse translation view. Readers can show Bengali, English, both, or Arabic only. Use dedicated Arabic and Bengali typefaces, comfortable line heights, and separate Arabic and translation size controls. Support light, sepia, and dark themes.
- Provide bookmarks and one-tap resume. Record the last visible verse by reference and keep settings and bookmarks on the device.
- Stream a selected reciter with play, pause, and next verse controls when a permitted feed is available. Audio shows offline availability independently from text. Keep the current verse visible during playback when the reader enables follow-along.

## Hadith library

- Offer complete named collections in Arabic where the source and edition can be published. Start with Sahih al-Bukhari and Sahih Muslim and support additional cataloged editions such as the other four collections of the Six Books. Preserve collection, book and hadith numbering as the source gives it and show the source of any grade.
- Offer an in-app bilingual Hadith encyclopedia with Bengali and English text from HadeethEnc. It contains selected narrations and is visibly labeled as a separate edition. The Hadith library shows verified translations alongside a collection when redistribution rights and citation alignment are established. Where a complete translation remains source-hosted, link to the publisher’s edition.
- Browse by collection and book, look up references, and bookmark a narration. Display a numbered record’s references alongside its text. Allow readers to save eligible collections or the bilingual encyclopedia for offline use.

## Sources and accuracy

- Use [Tanzil](https://tanzil.net/download/) for the Uthmani Quran text and preserve the publisher’s notice, text and update link. Keep search normalization separate from the displayed source.
- Use [Abu Bakr Zakaria](https://quranenc.com/en/browse/bengali_zakaria) for Bengali and [Rowwad Translation Center](https://quranenc.com/en/browse/english_rwwad) for English, with [QuranEnc](https://quranenc.com/en/home/about/conditions) attribution, edition/version, source links and footnotes as published. Give readers a Sources screen and link to source information in the reader.
- Use the Arabic corpus from [Samt QA's Open Hadith Data](https://github.com/samt-qa/open-hadith-data/releases/tag/v0.1.0). Retain the publisher's chapter structure, record numbering, source attribution, and release information. List the eight empty Tirmidhi source records in the data's source notice. Verify translator rights separately from the dataset license.
- Use [HadeethEnc](https://hadeethenc.com/en) for the bilingual encyclopedia and keep its publisher, version, citations, translation text, and explanatory material intact. Use a declared source for recitation; verify streaming terms and successful playback.
- Automated validation checks chapter counts, duplicates, language completeness, verse order and reference mapping before release. Source text is never machine-translated, paraphrased or generated. Source notes and grading are presented as supplied by the named edition.

## Offline and interface

Use a service worker to keep the app shell and fonts available after the initial visit. Offer an explicit download for the full Quran and separate downloads for Hadith content. Show sizes, progress, failures and available content. Readers can remove downloaded content without losing their last position or bookmarks. Versioned updates retain the previous readable copy until the replacement is ready.

Use a quiet reading layout with a surah or book navigator, a wide central page and a small toolbar. Use ivory and forest green as the light palette, a darker warm-green palette for the night theme, and typed Arabic rendered from verified sources. On phones the navigator opens over the reader and dismisses after selecting a reference. The application includes keyboard navigation, visible focus, clear right-to-left Arabic and left-to-right translations, and reduced-motion support.

## Acceptance and scope

- Verify that every Quran verse is available in all three languages and appears unchanged in the reader. Exercise reference navigation and last-read resume from a new browser session.
- Download the Quran and a Hadith collection in the browser, disconnect, reload, open a direct reference, and read. Verify removing a download preserves bookmarks.
- Verify desktop and mobile viewport layouts, Bengali glyphs, Arabic right-to-left reading, theme switching, keyboard access, audio status, and Cloudflare's deployable output.
- This release focuses on the Quran and Hadith readers. No login, social feed, fatwa assistant, or prayer-time module is needed. The builder selects data chunk sizes, component names, and efficient search implementation.
