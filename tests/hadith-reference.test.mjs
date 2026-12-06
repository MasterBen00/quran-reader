import assert from 'node:assert/strict';
import test from 'node:test';
import { createHadithMatcher, hadithPath } from '../app/utils/hadith.ts';
import { foldSearch, parseReference } from '../app/utils/content.ts';

test('Quran lookup accepts Bengali, Arabic and Persian digits for indexes and references', () => {
  for (const reference of ['2:255', '২:২৫৫', '٢:٢٥٥', '۲:۲۵۵', '２：２５５']) {
    assert.deepEqual(parseReference(reference), { surah: 2, ayah: 255 });
  }
  for (const number of ['2', '২', '٢', '۲']) assert.equal(foldSearch(number), '2');
  assert.equal(parseReference('২:২৫৫a'), undefined);
});

test('Hadith lookup recognizes translated digits and keeps exact edition numbers distinct', () => {
  const hadith = { id: '27.2', number: '27.2', ar: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ' };

  assert.equal(createHadithMatcher('Hadith #২৭.২')(hadith), true);
  assert.equal(createHadithMatcher('٢٧')(hadith), false);
  assert.equal(createHadithMatcher('الاعمال بالنيات')(hadith), true);
});

test('Hadith links keep the source record identifier in the fragment', () => {
  assert.equal(hadithPath('bukhari', '1', '27.2'), '/hadith/bukhari/1#hadith-27.2');
});
