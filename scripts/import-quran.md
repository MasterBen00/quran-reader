# Quran data

`python scripts/import-quran.py` downloads the publisher editions and regenerates the Quran JSON in `public/content/quran`. The importer uses the Python standard library. Add `--check` to compare the existing assets with the publisher editions without writing files. Run `python scripts/test_import_quran.py` to validate the generated assets offline.

The importer reads these sources directly. To use local copies, name the downloads as listed and pass `--source-dir` with their directory.

| Local name | Publisher source |
|---|---|
| `uthmani.xml` | [Tanzil Quran Text, Uthmani 1.1](https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=xml&marks=true&sajdah=true&alef=true&tatweel=true&agree=true) |
| `metadata.xml` | [Tanzil Quran Metadata 1.0](https://tanzil.net/res/text/metadata/quran-data.xml) |
| `bengali_zakaria.xml` | [Abu Bakr Zakaria, Bengali translation 1.1.1](https://quranenc.com/downloads/xml/bengali_zakaria_v1.1.1-xml.1.xml) |
| `english_rwwad.xml` | [Rowwad Translation Center, English translation 1.0.21](https://quranenc.com/downloads/xml/english_rwwad_v1.0.21-xml.1.xml) |
| `bengali.html` | [QuranEnc Bengali surah names](https://quranenc.com/bn/browse/bengali_zakaria) |

Tanzil publishes the Arabic text under its verbatim-use terms and the metadata under Creative Commons Attribution. Every chapter JSON contains the original text notice in `tanzilNotice`. The index records the edition and links to publisher instructions and updates. [Tanzil text license](https://tanzil.net/docs/Text_License) · [Tanzil metadata](https://tanzil.net/docs/quran_metadata)

QuranEnc permits conditional republication of the translations. The index includes each translator, publisher, version, and the original transcript fields from the XML download. The `checkUpdates` URL reports whether each edition is current. [Bengali translation and terms](https://quranenc.com/en/browse/bengali_zakaria) · [English translation and terms](https://quranenc.com/en/browse/english_rwwad)

`index.json` contains the 114 surahs, the 30 juz starts, sources, and the content version. The version is the first 24 hexadecimal characters of a SHA-256 digest of the index without its version and the ordered chapter SHA-256 digests. Each `surah-{id}.json` contains the numbered verses, the Tanzil notice, and an optional `bismillah`. Verse strings preserve the full publisher text and notes. Bengali notes include the publisher's bold emphasis tags.

Tanzil XML stores unnumbered Basmala openings in a separate `bismillah` attribute. Render it as a chapter opening when present. At 1:1, the Basmala is a numbered ayah and comes from the verse text. At 27:30 it is part of the verse. Surah 9 opens with verse 1. [Tanzil Basmala conventions](https://tanzil.net/docs/a_note_on_bismillah)
