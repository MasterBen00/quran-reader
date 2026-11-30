"""Import the publisher editions of the Quran and verify the reader's assets."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
from html import unescape
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen
from xml.etree import ElementTree


OUTPUT = Path(__file__).resolve().parents[1] / "public/content/quran"
TANZIL = "https://tanzil.net"
QURANENC = "https://quranenc.com"
TRANSLATIONS = (
    ("bn", "bengali_zakaria", "1.1.1", "Abu Bakr Zakaria"),
    ("en", "english_rwwad", "1.0.21", "Rowwad Translation Center"),
)
INPUTS = {
    "uthmani.xml": TANZIL + "/pub/download/index.php?"
    "quranType=uthmani&outType=xml&marks=true&sajdah=true&alef=true&tatweel=true&agree=true",
    "metadata.xml": TANZIL + "/res/text/metadata/quran-data.xml",
    "bengali.html": QURANENC + "/bn/browse/bengali_zakaria",
    **{
        f"{key}.xml": f"{QURANENC}/downloads/xml/{key}_v{version}-xml.1.xml"
        for _, key, version, _ in TRANSLATIONS
    },
}


def require(condition, error):
    if not condition:
        raise ValueError(error)


def fetch(url):
    request = Request(url, headers={"User-Agent": "QuranReaderSourceImport/1.0"})
    with urlopen(request, timeout=45) as response:
        return response.read()


def load_inputs(source_dir):
    if source_dir is not None:
        return {name: (source_dir / name).read_bytes() for name in INPUTS}
    with ThreadPoolExecutor(max_workers=4) as executor:
        return dict(zip(INPUTS, executor.map(fetch, INPUTS.values())))


def parse_metadata(xml, bengali_page):
    metadata = ElementTree.fromstring(xml)
    require(metadata.get("version") == "1.0", "Unexpected Tanzil metadata version")
    names = re.findall(
        r'<a class="surah_link[^>]+href="https://quranenc\.com/bn/browse/bengali_zakaria/'
        r'(\d+)(?:-1)?">(?:(?!</a>).)*?<h2 class="fs20 fw-bolder">([^<]+)</h2>',
        bengali_page.decode("utf-8"),
        re.DOTALL,
    )
    require([int(number) for number, _ in names] == list(range(1, 115)), "Bengali surah names are incomplete")
    surahs = [
        {
            "id": int(surah.attrib["index"]),
            "name": surah.attrib["tname"],
            "nameAr": surah.attrib["name"],
            "nameBn": unescape(names[ordinal - 1][1]),
            "english": surah.attrib["ename"],
            "verseCount": int(surah.attrib["ayas"]),
            "revelation": surah.attrib["type"],
        }
        for ordinal, surah in enumerate(metadata.findall("./suras/sura"), 1)
    ]
    require([surah["id"] for surah in surahs] == list(range(1, 115)), "Expected 114 surahs in publication order")
    require(sum(surah["verseCount"] for surah in surahs) == 6236, "Expected 6,236 verses in Tanzil metadata")
    juz = [
        {"number": int(marker.attrib["index"]), "surah": int(marker.attrib["sura"]), "ayah": int(marker.attrib["aya"])}
        for marker in metadata.findall("./juzs/juz")
    ]
    require([marker["number"] for marker in juz] == list(range(1, 31)), "Expected 30 numbered juz")
    previous = (0, 0)
    for marker in juz:
        surah, ayah = marker["surah"], marker["ayah"]
        require(1 <= surah <= 114 and 1 <= ayah <= surahs[surah - 1]["verseCount"], f"Invalid juz reference {marker}")
        require((surah, ayah) > previous, f"Juz references are out of order at {marker}")
        previous = surah, ayah
    require((juz[0]["surah"], juz[0]["ayah"]) == (1, 1), "The first juz must start at 1:1")
    return surahs, juz


def parse_translation(xml, key, version):
    root = ElementTree.fromstring(xml)
    meta = root.find("meta")
    require(meta is not None and meta.findtext("id") == key, f"Unexpected translation key for {key}")
    updated = meta.findtext("updated_at", "")
    update_url = f"{QURANENC}/check/{key}/v{version}-xml.1"
    browse_url = f"{QURANENC}/en/browse/{key}"
    require(updated.endswith(f"(v{version}-xml.1)"), f"Unexpected translation version for {key}")
    require(meta.findtext("check_updates") == update_url, f"Unexpected update link for {key}")
    require(meta.findtext("url") == browse_url, f"Unexpected publication link for {key}")
    require(meta.findtext("source") == QURANENC, f"Unexpected translation source for {key}")
    chapters = root.findall("./sura_list/sura")
    require([int(chapter.attrib["number"]) for chapter in chapters] == list(range(1, 115)), f"Misordered surahs in {key}")
    transcript = {child.tag: child.text for child in meta}
    return chapters, transcript


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def build_assets(inputs):
    surahs, juz = parse_metadata(inputs["metadata.xml"], inputs["bengali.html"])
    arabic_xml = inputs["uthmani.xml"]
    notice = re.search(r"<!--\s*?(# PLEASE DO NOT REMOVE[\s\S]+?#[=]+)\s*?-->", arabic_xml.decode("utf-8"))
    require(notice is not None and "Uthmani, Version 1.1" in notice[1], "Missing Tanzil Uthmani 1.1 notice")
    arabic = ElementTree.fromstring(arabic_xml).findall("./sura")
    require([int(chapter.attrib["index"]) for chapter in arabic] == list(range(1, 115)), "Misordered surahs in Uthmani XML")
    sources = [
        {
            "name": "Tanzil Project · Hafs Uthmani Quran text",
            "url": TANZIL + "/download/",
            "version": "1.1",
            "license": "Creative Commons Attribution 3.0 and Tanzil verbatim-use terms",
            "licenseUrl": TANZIL + "/docs/Text_License",
            "checkUpdates": TANZIL + "/updates/",
        },
        {
            "name": "Tanzil Quran metadata",
            "url": TANZIL + "/docs/quran_metadata",
            "version": "1.0",
            "license": "Creative Commons Attribution",
        },
    ]
    translations = {}
    for lang, key, version, translator in TRANSLATIONS:
        chapters, transcript = parse_translation(inputs[f"{key}.xml"], key, version)
        translations[lang] = chapters
        sources.append({
            "name": f"{translator} · QuranEnc",
            "url": transcript["url"],
            "version": version,
            "license": "QuranEnc conditional republication terms",
            "licenseUrl": transcript["url"],
            "checkUpdates": transcript["check_updates"],
            "transcript": transcript,
        })

    index = {"surahs": surahs, "juz": juz, "sources": sources}
    assets = {}
    version_hash = hashlib.sha256(json_bytes(index))
    numbered_basmala = arabic[0][0].attrib["text"]
    for surah in surahs:
        number = surah["id"]
        ar = arabic[number - 1].findall("./aya")
        bn = translations["bn"][number - 1].findall("./aya")
        en = translations["en"][number - 1].findall("./aya")
        expected = list(range(1, surah["verseCount"] + 1))
        for verses, field in ((ar, "index"), (bn, "number"), (en, "number")):
            require(
                [int(verse.attrib[field]) for verse in verses] == expected,
                f"Verse counts or references disagree in surah {number}",
            )
        chapter = {"id": number}
        bismillah = ar[0].get("bismillah")
        expects_opening = number not in {1, 9}
        require(bool(bismillah) == expects_opening, f"Incorrect Basmala metadata for surah {number}")
        require(all("bismillah" not in verse.attrib for verse in ar[1:]), f"Unexpected Basmala after {number}:1")
        if bismillah:
            expected_basmala = numbered_basmala.replace("بِ", "بِّ", 1) if number in {95, 97} else numbered_basmala
            require(bismillah == expected_basmala, f"Unexpected Basmala spelling in surah {number}")
            require(not ar[0].attrib["text"].startswith(bismillah), f"Duplicate Basmala in surah {number}")
            chapter["bismillah"] = bismillah

        verses = []
        for ayah, (arabic_verse, bengali_verse, english_verse) in enumerate(zip(ar, bn, en), 1):
            verse = {
                "id": ayah,
                "ar": arabic_verse.attrib["text"],
                "bn": bengali_verse.findtext("translation", ""),
                "en": english_verse.findtext("translation", ""),
            }
            require(all(verse[lang].strip() for lang in ("ar", "bn", "en")), f"Missing text at {number}:{ayah}")
            for lang, translation in (("bn", bengali_verse), ("en", english_verse)):
                footnotes = translation.findtext("footnotes")
                require(footnotes is not None, f"Missing {lang} footnotes field at {number}:{ayah}")
                if footnotes:
                    verse[f"{lang}Notes"] = footnotes
            verses.append(verse)
        chapter["verses"] = verses
        chapter["tanzilNotice"] = notice[1]
        content = json_bytes(chapter)
        assets[f"surah-{number}.json"] = content
        version_hash.update(hashlib.sha256(content).digest())

    index["version"] = version_hash.hexdigest()[:24]
    assets["index.json"] = json_bytes(index)
    return assets, index["version"]


def publish(assets):
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT.parent) as temporary:
        stage = Path(temporary) / "quran"
        stage.mkdir()
        for name, content in assets.items():
            (stage / name).write_bytes(content)
        previous = Path(temporary) / "previous"
        if OUTPUT.exists():
            OUTPUT.rename(previous)
        try:
            stage.rename(OUTPUT)
        except OSError:
            if previous.exists():
                previous.rename(OUTPUT)
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, help="read publisher files from this directory instead of fetching")
    parser.add_argument("--check", action="store_true", help="compare generated JSON to existing assets without writing")
    args = parser.parse_args()
    try:
        assets, version = build_assets(load_inputs(args.source_dir))
        if args.check:
            require({file.name for file in OUTPUT.glob("*.json")} == assets.keys(), "Unexpected or missing Quran JSON assets")
            for name, content in assets.items():
                require((OUTPUT / name).read_bytes() == content, f"Published Quran asset differs from publisher data: {name}")
        else:
            publish(assets)
    except (ValueError, OSError, ElementTree.ParseError) as error:
        parser.exit(1, f"Quran import failed: {error}\n")
    print(f"{'Verified' if args.check else 'Generated'} 114 surahs, 6,236 trilingual ayahs, and 30 juz (version {version}).")


if __name__ == "__main__":
    main()
