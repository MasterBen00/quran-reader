# Hadith sources

## The six Arabic collections

Classical Arabic text in the public domain. Structured data and editorial corrections from **open-hadith-data by samt-qa**, version **0.1.0**, licensed under **CC BY 4.0**. The reader selects the six collections and groups the original records by the source's book index. It preserves the Arabic text, print numbers, subnumbers, and volume and page citations. The Arabic release uses undiacritized text and excludes modern editors' grades and commentary. [Release and downloadable source data](https://github.com/samt-qa/open-hadith-data/releases/tag/v0.1.0) · [License and attribution](https://github.com/samt-qa/open-hadith-data/blob/v0.1.0/LICENSE-DATA.md) · [Edition provenance](https://github.com/samt-qa/open-hadith-data/blob/v0.1.0/PROVENANCE.md)

| Collection | Books | Readable records | Arabic print edition | English edition | Bengali edition |
| --- | ---: | ---: | --- | --- | --- |
| Sahih al-Bukhari | 97 | 7,481 | [Al-Sultaniyya, photographed in Tawq al-Najah](https://shamela.ws/book/1681) | [Sunnah.com](https://sunnah.com/bukhari) | [Tawheed Publications](https://www.hadithbd.com/hadith/bukhari/) |
| Sahih Muslim | 56 | 7,733 | [The Turkish edition](https://shamela.ws/book/711) | [Sunnah.com](https://sunnah.com/muslim) | [Hadith Academy](https://www.hadithbd.com/hadith/muslim/) |
| Sunan Abi Dawud | 50 | 5,274 | [Muhyi al-Din Abd al-Hamid](https://shamela.ws/book/1726) | [Sunnah.com](https://sunnah.com/abudawud) | [Allamah Albani Academy](https://www.hadithbd.com/hadith/abu-dawud/) |
| Jamiʿ al-Tirmidhi | 51 | 4,336 | [Bashshar Awwad Ma'ruf](https://shamela.ws/book/7895) | [Sunnah.com](https://sunnah.com/tirmidhi) | [Husain al-Madani](https://www.hadithbd.com/hadith/tirmidhi/) |
| Sunan al-Nasa'i | 52 | 5,765 | [The Egyptian edition](https://shamela.ws/book/829) | [Sunnah.com](https://sunnah.com/nasai) | [Hadith Academy](https://www.hadithbd.com/hadith/nasai/) |
| Sunan Ibn Majah | 38 | 4,341 | [Muhammad Fu'ad Abd al-Baqi](https://shamela.ws/book/1198) | [Sunnah.com](https://sunnah.com/ibnmajah) | [Tawheed Publications](https://www.hadithbd.com/hadith/ibn-majah/) |

The al-Tirmidhi release has eight numbered records without Arabic text. The reader omits 2086, 2088, 2089, 2153, 2154, 2161, 2300, and 2439. The other five collections present every record of their named releases. Numbering and the grouping of variants depend on the print edition. The translation links open the entire corresponding English or Bengali edition at its source.

## HadeethEnc encyclopedia

Published by **HadeethEnc.com** as the **Encyclopedia of Translated Prophetic Hadiths**. The reader presents the 1,925 selections that appear in all three publisher releases, with each available explanation, benefit, grade, citation, and link. Every selection appears once in the first publisher category that contains it. The data retains the other category memberships and the publisher's version notice for each language. The numbers in this edition are HadeethEnc entry IDs. [HadeethEnc project](https://hadeethenc.com/en/home/about) · [Republication terms and downloads](https://new.hadeethenc.com/en/#downloads)

| Language | Publisher version | Publisher edition |
| --- | --- | --- |
| Arabic | v1.8.0 | [Arabic encyclopedia](https://hadeethenc.com/ar) |
| Bengali | v1.59.0 | [Bengali encyclopedia](https://hadeethenc.com/bn) |
| English | v1.25.0 | [English encyclopedia](https://hadeethenc.com/en) |

## Rebuilding and checking the data

Run `python scripts/import-hadith.py --check` to validate deployed files without fetching source material. Run `python scripts/import-hadith.py --verify` to compare them byte for byte with a fresh import of the pinned releases and cached category responses. Run `python scripts/import-hadith.py` to regenerate the JSON. The importer uses Python 3.11 or later and curl. Its `--cache-dir` option persists the publisher CSVs, Arabic release archive, and category API snapshots for repeatable verification.
