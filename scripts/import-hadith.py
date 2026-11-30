#!/usr/bin/env python3
"""Build or check the reader's Hadith data from pinned publisher releases."""

import argparse
import csv
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile


PROJECT = Path(__file__).resolve().parents[1]
OUTPUT = PROJECT / "public" / "content" / "hadith"
DEFAULT_CACHE = Path(tempfile.gettempdir()) / "quran-reader-hadith-import"
FILE_LIMIT = 25 * 1024 * 1024
SAMT = "https://github.com/samt-qa/open-hadith-data"
SAMT_VERSION = "0.1.0"
SAMT_RELEASE = f"{SAMT}/releases/tag/v{SAMT_VERSION}"
SAMT_ARCHIVE = f"open-hadith-data-{SAMT_VERSION}"
SAMT_SHA = "7d3a5f32f9a509affbb6921b8bbeaf589261e844a1e9db2a2779ea7797f20d7d"
ENC = "https://hadeethenc.com"
ENC_TERMS = "https://new.hadeethenc.com/en/#downloads"
ENC_RELEASES = {
    "ar": ("v1.8.0", 3582, "81d58b15f67efe56a8e12dd274953019ad643e13b28500978c33bd6ecdcfed74"),
    "bn": ("v1.59.0", 1925, "d532a081a79ef99ad4826547bb71d3db09d0c5047ab72aac7076244dad340e0a"),
    "en": ("v1.25.0", 2328, "a65e73317685f69cee26e56d2376516e375557b2e48a1d109a7eff5a6f07f48a"),
}
ENC_COUNT = 1925
EMPTY_ARABIC_RECORDS = {
    "tirmidhi": {"2086", "2088", "2089", "2153", "2154", "2161", "2300", "2439"},
}
COLLECTIONS = {
    "bukhari": (
        "Sahih al-Bukhari", "صحيح البخاري", "সহীহ বুখারী", "Muhammad ibn Isma'il al-Bukhari",
        "bukhari", "Tawheed Publications", 7481, 97,
    ),
    "muslim": (
        "Sahih Muslim", "صحيح مسلم", "সহীহ মুসলিম", "Muslim ibn al-Hajjaj",
        "muslim", "Hadith Academy", 7733, 56,
    ),
    "abudawud": (
        "Sunan Abi Dawud", "سنن أبي داود", "সুনান আবূ দাউদ", "Abu Dawud al-Sijistani",
        "abu-dawud", "Allamah Albani Academy", 5274, 50,
    ),
    "tirmidhi": (
        "Jamiʿ al-Tirmidhi", "جامع الترمذي", "সুনান আত তিরমিজী", "Muhammad ibn Isa al-Tirmidhi",
        "tirmidhi", "Husain al-Madani", 4344, 51,
    ),
    "nasai": (
        "Sunan al-Nasa'i", "سنن النسائي", "সুনান আন-নাসায়ী", "Ahmad ibn Shu'ayb al-Nasa'i",
        "nasai", "Hadith Academy", 5765, 52,
    ),
    "ibnmajah": (
        "Sunan Ibn Majah", "سنن ابن ماجه", "সুনান ইবনু মাজাহ", "Muhammad ibn Yazid Ibn Majah",
        "ibn-majah", "Tawheed Publications", 4341, 38,
    ),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def digest_file(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def download(cache, filename, url, digest=None):
    path = cache / filename
    if not path.is_file():
        staging = path.with_suffix(path.suffix + ".download")
        try:
            subprocess.run(
                ["curl", "--fail", "--silent", "--show-error", "--location", "--retry", "2",
                 "--max-time", "180", "--output", str(staging), url],
                check=True,
            )
            if digest:
                require(digest_file(staging) == digest, f"Publisher download changed: {url}")
            staging.replace(path)
        finally:
            staging.unlink(missing_ok=True)
    if digest:
        require(digest_file(path) == digest, f"Unexpected SHA-256 for {path}")
    return path


def read_samt(archive, key, release):
    member = f"jsonl/{key}.jsonl.gz"
    compressed = archive.read(f"{SAMT_ARCHIVE}/{member}")
    require(
        hashlib.sha256(compressed).hexdigest() == release["files"][member]["sha256"],
        f"Publisher checksum mismatch for {member}",
    )
    return [json.loads(line) for line in gzip.decompress(compressed).decode("utf-8").split("\n") if line]


def arabic_collection(key, config, release, archive, files):
    title, title_ar, title_bn, author, bengali_slug, bengali_publisher, expected_count, expected_books = config
    edition = release["editions"][key]
    edition_url = f'https://shamela.ws/book/{edition["shamela_id"]}'
    rows = read_samt(archive, key, release)
    require(
        len(rows) == release["counts"][key] == expected_count,
        f"{key} has {len(rows)} records, expected {expected_count}",
    )
    require(len({row["id"] for row in rows}) == len(rows), f"{key} has duplicate publisher record IDs")
    empty = {row["id"].split(":", 1)[1] for row in rows if not row["text"].strip()}
    require(empty == EMPTY_ARABIC_RECORDS.get(key, set()), f"Unexpected empty publisher records in {key}: {sorted(empty)}")
    books = {}
    book_titles = {}
    for row in rows:
        require(row["edition"] == edition and row["collection"] == key, f"Unexpected edition for {row['id']}")
        require(row["loc"], f"Incomplete print location for {row['id']}")
        kit = row["kitab"]
        book_id = str(kit["n"])
        require(kit["title"] and book_titles.setdefault(book_id, kit["title"]) == kit["title"],
                f"Conflicting book titles at {key}/{book_id}")
        prefix, local_id = row["id"].split(":", 1)
        require(prefix == key and re.fullmatch(r"(?:u?\d+)(?:\.\d+)?", local_id),
                f"Unexpected publisher ID {row['id']}")
        if local_id in empty:
            continue

        printed = row["numbers"]["printed"]
        require(row["number"] == (printed[0] if printed else None), f"Print number mismatch at {row['id']}")
        locations = ", ".join(f'{where["juz"]}:{where["page"]}' for where in row["loc"])
        printed_display = ", ".join(map(str, printed)) if printed else "Unnumbered"
        citation = [title, f"book {book_id}", printed_display]
        if row["numbers"].get("sub"):
            citation[-1] += f' ({row["numbers"]["sub"]})'
        if row["numbers"].get("abd_al_baqi"):
            citation.append(f'Abd al-Baqi {row["numbers"]["abd_al_baqi"]}')
        citation.append(f"vol./p. {locations}")
        chapter = row["bab"]
        record = {
            "id": local_id,
            "number": str(row["number"]) if row["number"] is not None else "",
            "ar": row["text"],
            "reference": " · ".join(citation),
            "sourceUrl": edition_url,
            "sourceId": row["id"],
            "chapter": chapter,
            "sourceNumbers": row["numbers"],
            "sourceReferences": row["refs"],
            "printLocations": row["loc"],
        }
        if chapter["title"]:
            record["title"] = chapter["title"]
            record["titleAr"] = chapter["title"]
        books.setdefault(book_id, []).append(record)

    require(len(books) == expected_books, f"{key} has {len(books)} books, expected {expected_books}")
    for book_id, records in books.items():
        files[f"{key}/{book_id}.json"] = {
            "collection": key,
            "book": book_id,
            "edition": edition,
            "hadiths": records,
        }
    english_url = f"https://sunnah.com/{key}"
    description = f"Arabic text of the {title} print edition cataloged by Shamela, with its book and hadith references."
    if empty:
        description += f" The digital release has {len(empty)} numbered entries without text."
    return {
        "id": key,
        "title": title,
        "titleAr": title_ar,
        "titleBn": title_bn,
        "author": author,
        "description": description,
        "count": len(rows) - len(empty),
        "languages": ["ar"],
        "books": [
            {"id": book_id, "title": book_titles[book_id], "titleAr": book_titles[book_id], "count": len(records)}
            for book_id, records in books.items()
        ],
        "source": {
            "name": "open-hadith-data by samt-qa",
            "url": SAMT_RELEASE,
            "version": f"v{SAMT_VERSION}",
            "license": "CC BY 4.0 dataset · public-domain classical Arabic",
            "licenseUrl": f"{SAMT}/blob/v{SAMT_VERSION}/LICENSE-DATA.md",
            "edition": edition["name"],
            "editionUrl": edition_url,
            **({"emptyRecords": sorted(empty, key=int)} if empty else {}),
        },
        "downloadable": True,
        "externalUrl": english_url,
        "externalEditions": [
            {"language": "en", "name": "Sunnah.com", "url": english_url},
            {"language": "bn", "name": bengali_publisher, "url": f"https://www.hadithbd.com/hadith/{bengali_slug}/"},
        ],
    }


def read_translation(cache, language):
    version, expected_count, checksum = ENC_RELEASES[language]
    url = f"https://new.hadeethenc.com/en/browse/download/{language}/csv"
    path = download(cache, f"enc-{language}.source", url, checksum)
    with path.open(encoding="utf-8-sig", newline="") as stream:
        notice = next(csv.reader(stream))[0]
        version_match = re.search(r"\((v\d+\.\d+\.\d+)\)", notice)
        require(version_match and version_match[1] == version, f"Unexpected HadeethEnc {language} version")
        table = list(csv.DictReader(stream))
    translations = {row["id"]: row for row in table}
    require(len(translations) == len(table) == expected_count, f"Unexpected HadeethEnc {language} count or duplicate IDs")
    require(all(
        row["id"].isdigit()
        and row["link"] == f'{ENC}/{language}/browse/hadith/{row["id"]}'
        and all(row[field].strip() for field in ("title", "hadith_text", "explanation", "grade", "takhrij"))
        for row in table
    ), f"HadeethEnc {language} includes invalid or incomplete narration records")
    return translations, {"version": version, "url": url, "sha256": checksum, "notice": notice}


def encyclopedia_record(hadith_id, arabic, bengali, english, categories):
    record = {
        "id": hadith_id,
        "number": hadith_id,
        "categoryIds": categories,
        "wordMeaningsAr": arabic["word_meanings"],
    }
    field_map = {
        "title": "title",
        "explanation": "notes",
        "benefits": "benefits",
        "grade": "grade",
        "takhrij": "reference",
        "link": "sourceUrl",
    }
    for language, suffix, row in (("ar", "Ar", arabic), ("bn", "Bn", bengali), ("en", "En", english)):
        record[language] = row["hadith_text"]
        for source_field, name in field_map.items():
            field = name if language == "en" and name in ("title", "grade", "reference", "sourceUrl") else name + suffix
            record[field] = row[source_field]

    # The translations ship Arabic columns from their own release. Retain their variants.
    for suffix, row in (("Bn", bengali), ("En", english)):
        variants = {
            name: row[f"{name}_ar"]
            for name in ("title", "hadith_text", "explanation", "benefits", "grade", "takhrij")
            if row[f"{name}_ar"] != arabic[name]
        }
        if variants:
            record[f"sourceArabic{suffix}"] = variants
    return record


def encyclopedia(cache, files):
    languages = ("ar", "bn", "en")
    translations, editions, titles = {}, {}, {}
    api = f"{ENC}/api/v1"
    for language in languages:
        translations[language], editions[language] = read_translation(cache, language)
        file = download(cache, f"categories-{language}.json", f"{api}/categories/list/?language={language}")
        titles[language] = {
            category["id"]: category["title"] for category in json.loads(file.read_bytes())
            if category["parent_id"] is None
        }
    require(set(titles["en"]) == set(titles["ar"]) == set(titles["bn"]), "HadeethEnc root categories differ by language")
    common_ids = set.intersection(*(set(narrations) for narrations in translations.values()))
    require(len(common_ids) == ENC_COUNT, f"Expected {ENC_COUNT} narrations shared by all three HadeethEnc releases")
    memberships = {hadith_id: [] for hadith_id in common_ids}
    root_categories = sorted(titles["en"], key=int)
    for book_id in root_categories:
        url = f"{api}/hadeeths/list/?language=en&category_id={book_id}&page=1&per_page=1500"
        file = download(cache, f"category-{book_id}.json", url)
        page = json.loads(file.read_bytes())
        require(page["meta"]["last_page"] == 1 and len(page["data"]) == page["meta"]["total_items"],
                f"Incomplete HadeethEnc category {book_id}")
        for row in page["data"]:
            if row["id"] in memberships:
                memberships[row["id"]].append(book_id)
    require(all(memberships.values()), "Some HadeethEnc narrations are missing a publisher category")
    records = {book_id: [] for book_id in root_categories}
    for hadith_id, arabic in translations["ar"].items():
        if hadith_id in common_ids:
            categories = memberships[hadith_id]
            # Display a narration once even when the publisher lists it under multiple categories.
            records[categories[0]].append(encyclopedia_record(
                hadith_id, arabic, translations["bn"][hadith_id], translations["en"][hadith_id], categories,
            ))
    books = []
    for book_id, hadiths in records.items():
        books.append({
            "id": book_id, "title": titles["en"][book_id], "titleAr": titles["ar"][book_id],
            "titleBn": titles["bn"][book_id], "count": len(hadiths),
        })
        files[f"hadeethenc/{book_id}.json"] = {
            "collection": "hadeethenc", "book": book_id, "sourceEditions": editions, "hadiths": hadiths,
        }

    return {
        "id": "hadeethenc",
        "title": "Encyclopedia of Translated Prophetic Hadiths",
        "titleAr": "موسوعة الأحاديث النبوية المترجمة",
        "titleBn": "অনূদিত হাদীস বিশ্বকোষ",
        "description": "Selected narrations with Arabic text and Bengali and English translations, explanations and references from HadeethEnc.",
        "count": len(common_ids),
        "languages": ["ar", "bn", "en"],
        "books": books,
        "source": {
            "name": "HadeethEnc.com",
            "url": f"{ENC}/en",
            "version": " · ".join(f"{language.upper()} {editions[language]['version']}" for language in languages),
            "license": "HadeethEnc republication terms",
            "licenseUrl": ENC_TERMS,
            "editions": editions,
        },
        "downloadable": True,
        "externalUrl": f"{ENC}/en",
        "externalEditions": [
            {"language": language, "name": "HadeethEnc.com", "url": f"{ENC}/{language}"}
            for language in languages
        ],
    }


def generate(cache):
    files = {}
    archive_name = f"{SAMT_ARCHIVE}.zip"
    archive_url = f"{SAMT}/releases/download/v{SAMT_VERSION}/{archive_name}"
    path = download(cache, archive_name, archive_url, SAMT_SHA)
    with zipfile.ZipFile(path) as archive:
        release = json.loads(archive.read(f"{SAMT_ARCHIVE}/manifest.json"))
        require(release["version"] == SAMT_VERSION and release["vowels"] == "stripped", "Unexpected Arabic release")
        collections = [
            arabic_collection(key, config, release, archive, files) for key, config in COLLECTIONS.items()
        ]
    collections.append(encyclopedia(cache, files))
    output = {}
    sizes = {collection["id"]: 0 for collection in collections}
    for filename, payload in sorted(files.items()):
        content = encoded(payload)
        require(len(content) <= FILE_LIMIT, f"{filename} exceeds the 25 MiB Cloudflare asset limit")
        output[filename] = content
        sizes[payload["collection"]] += len(content)
    for collection in collections:
        collection["bytes"] = sizes[collection["id"]]
    output["index.json"] = encoded({"version": version_digest(collections, output), "collections": collections})
    return output, collections


def version_digest(collections, files):
    version_hash = hashlib.sha256(encoded(collections))
    for filename, content in sorted(files.items()):
        version_hash.update(encoded(filename))
        version_hash.update(content)
    return version_hash.hexdigest()


def check_assets():
    manifest = json.loads((OUTPUT / "index.json").read_bytes())
    files = {}
    collections = manifest["collections"]
    for collection in collections:
        key = collection["id"]
        count, byte_size = 0, 0
        record_ids = set()
        for book in collection["books"]:
            filename = f'{key}/{book["id"]}.json'
            data = (OUTPUT / filename).read_bytes()
            require(len(data) <= FILE_LIMIT, f"{filename} exceeds the 25 MiB Cloudflare asset limit")
            payload = json.loads(data)
            require(payload["collection"] == key and payload["book"] == book["id"],
                    f"Mismatched collection or book in {filename}")
            require(len(payload["hadiths"]) == book["count"], f"Mismatched book count in {filename}")
            for record in payload["hadiths"]:
                record_id = record["id"]
                require(record_id not in record_ids, f"Duplicate record ID {record_id} in {key}")
                require(all(record.get(language, "").strip() for language in collection["languages"]),
                        f"Missing language for {key}/{record_id}")
                record_ids.add(record_id)
            files[filename] = data
            count += len(payload["hadiths"])
            byte_size += len(data)
        require(count == collection["count"] and byte_size == collection["bytes"],
                f"Mismatched collection record count or download size for {key}")
    existing = {path.relative_to(OUTPUT).as_posix() for path in OUTPUT.rglob("*.json")}
    require(existing == {*files, "index.json"}, f"Unexpected generated assets: {sorted(existing - set(files) - {'index.json'})}")
    require(version_digest(collections, files) == manifest["version"], "Hadith asset version digest does not match")
    return len(existing), collections


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE, help="Directory for original publisher files")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--verify", action="store_true", help="Verify generated assets against the original publisher files")
    mode.add_argument("--check", action="store_true", help="Verify the shipped assets offline")
    args = parser.parse_args()
    if args.check:
        count, collections = check_assets()
        print(f"Verified {count} shipped JSON assets for {len(collections)} Hadith collections")
        return
    args.cache_dir.mkdir(parents=True, exist_ok=True)
    files, collections = generate(args.cache_dir)

    for filename, content in files.items():
        path = OUTPUT / filename
        if args.verify:
            require(path.is_file() and path.read_bytes() == content, f"Generated output differs: {path}")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            staging = path.with_suffix(".json.tmp")
            staging.write_bytes(content)
            staging.replace(path)
    check_assets()
    for collection in collections:
        print(f"{collection['id']}: {collection['count']:,} records across {len(collection['books'])} books")
    print(f"{'Verified' if args.verify else 'Generated'} {len(files)} JSON assets")


if __name__ == "__main__":
    main()
