import hashlib
import json
from pathlib import Path
import re
import unittest


DATA = Path(__file__).resolve().parents[1] / "public/content/quran"


class QuranDataTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = json.loads((DATA / "index.json").read_bytes())
        cls.chapters = {
            number: json.loads((DATA / f"surah-{number}.json").read_bytes())
            for number in range(1, 115)
        }

    def test_contains_every_numbered_verse_in_all_three_languages(self):
        self.assertEqual(len(list(DATA.glob("surah-*.json"))), 114)
        self.assertEqual([s["id"] for s in self.index["surahs"]], list(range(1, 115)))
        self.assertEqual(sum(s["verseCount"] for s in self.index["surahs"]), 6236)
        for surah in self.index["surahs"]:
            with self.subTest(surah=surah["id"]):
                chapter = self.chapters[surah["id"]]
                self.assertEqual(chapter["id"], surah["id"])
                self.assertRegex(surah["nameBn"], r"[\u0980-\u09ff]")
                self.assertEqual(
                    [v["id"] for v in chapter["verses"]], list(range(1, surah["verseCount"] + 1))
                )
                for verse in chapter["verses"]:
                    self.assertTrue(all(verse[lang].strip() for lang in ("ar", "bn", "en")))

    def test_contains_exact_juz_starts(self):
        starts = (
            (1, 1), (2, 142), (2, 253), (3, 93), (4, 24), (4, 148),
            (5, 82), (6, 111), (7, 88), (8, 41), (9, 93), (11, 6),
            (12, 53), (15, 1), (17, 1), (18, 75), (21, 1), (23, 1),
            (25, 21), (27, 56), (29, 46), (33, 31), (36, 28), (39, 32),
            (41, 47), (46, 1), (51, 31), (58, 1), (67, 1), (78, 1),
        )
        self.assertEqual(
            self.index["juz"],
            [{"number": i, "surah": surah, "ayah": ayah} for i, (surah, ayah) in enumerate(starts, 1)],
        )

    def test_preserves_basmala_numbering_and_variants(self):
        numbered = self.chapters[1]["verses"][0]["ar"]
        self.assertTrue(numbered.startswith("بِسْمِ "))
        self.assertTrue(self.chapters[27]["verses"][29]["ar"].endswith(numbered))
        for number, chapter in self.chapters.items():
            with self.subTest(surah=number):
                if number in {1, 9}:
                    self.assertNotIn("bismillah", chapter)
                    continue
                bismillah = chapter["bismillah"]
                expected = numbered.replace("بِ", "بِّ", 1) if number in {95, 97} else numbered
                self.assertEqual(bismillah, expected)
                self.assertFalse(chapter["verses"][0]["ar"].startswith(bismillah))

    def test_preserves_footnotes_and_publisher_notices(self):
        rows = [verse for chapter in self.chapters.values() for verse in chapter["verses"]]
        self.assertEqual(sum(bool(row.get("bnNotes")) for row in rows), 3608)
        self.assertEqual(sum(bool(row.get("enNotes")) for row in rows), 2216)
        self.assertIn("<b>", self.chapters[1]["verses"][0]["bnNotes"])
        for chapter in self.chapters.values():
            self.assertIn("Tanzil Quran Text (Uthmani, Version 1.1)", chapter["tanzilNotice"])
            self.assertIn("http://tanzil.net/updates/", chapter["tanzilNotice"])
        self.assertEqual([source["version"] for source in self.index["sources"]], ["1.1", "1.0", "1.1.1", "1.0.21"])

    def test_content_version_identifies_index_and_all_chapter_bytes(self):
        index = self.index.copy()
        version = index.pop("version")
        payload = json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n"
        digest = hashlib.sha256(payload.encode("utf-8"))
        for number in self.chapters:
            digest.update(hashlib.sha256((DATA / f"surah-{number}.json").read_bytes()).digest())
        self.assertTrue(re.fullmatch(r"[a-f0-9]{24}", version))
        self.assertEqual(version, digest.hexdigest()[:24])


if __name__ == "__main__":
    unittest.main()
