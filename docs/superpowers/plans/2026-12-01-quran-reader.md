# Quran and Hadith reader implementation plan

> Implement and verify individual content and reading workflows before the integrated release.

**Goal** Give users a complete Arabic Quran with Bengali and English translations, book-based Hadith reading, and reliable offline access.

**Architecture** Nuxt 4 static app on Cloudflare Workers Assets. Public text is versioned static data. Private progress and offline files are local. Reuse the Bookshelf D1 binding if a server feature later needs persistence.

**Tech stack** Vue 3, Nuxt 4, TypeScript, Web Service Workers, Cache Storage, static JSON.

**Spec** [Reader design](../specs/2026-12-01-quran-reader-design.md)

## Constraints

Verify publisher, edition and content integrity. Keep Scripture verbatim. Use independent Quran and Hadith content packs and never create a new D1 database. Keep the first release installable and readable without an account.

## Work

- [x] Build and validate Quran content. Generate public/content/quran/index.json and surah-{id}.json from publishers. Check exactly 114 surahs, 6,236 ayahs, a 1-to-1 language match and 30 juz markers.
- [x] Build and validate Hadith content. Generate public/content/hadith/index.json and collection-specific book files. Keep source-level numbering, author information, source links and explicit bilingual encyclopedia coverage.
- [x] Implement app shell, experience, routing, language and paper settings. Test route refs, bookmark persistence and intent-preserving offline fallback.
- [x] Implement offline downloads and shell. Verify full Quran and individual collection downloads, retrieval after a network loss, and independent removal. Keep failed downloads retryable.
- [x] Build and run browser QA on desktop and phone. Check native text display, chapter navigation, full-text search, source links, reader and Hadith resume, downloads and controls. Validate Workers storage limits and Wrangler dry run.
