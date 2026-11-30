import assert from 'node:assert/strict';
import test from 'node:test';
import { createHadithMatcher, hadithPath } from '../app/utils/hadith.ts';

test('Hadith lookup recognizes translated digits and keeps exact edition numbers distinct', () => {
  const hadith = { id: '27.2', number: '27.2', ar: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ' };

  assert.equal(createHadithMatcher('Hadith #২৭.২')(hadith), true);
  assert.equal(createHadithMatcher('٢٧')(hadith), false);
  assert.equal(createHadithMatcher('الاعمال بالنيات')(hadith), true);
});

test('Hadith links keep the source record identifier in the fragment', () => {
  assert.equal(hadithPath('bukhari', '1', '27.2'), '/hadith/bukhari/1#hadith-27.2');
});
