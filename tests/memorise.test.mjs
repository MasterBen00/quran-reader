import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { cleanVerseIds, wordEnds } from '../app/utils/memorise.ts';

// The app's bundler resolves imports without an extension. Node needs one.
registerHooks({
  resolve(specifier, context, next) {
    return next(/^\.\/[\w-]+$/.test(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { parseReadingBackup } = await import('../app/utils/reading-backup.ts');

test('word positions cover every stored verse without changing its text', () => {
  for (let surah = 1; surah <= 114; surah++) {
    const file = new URL(`../public/content/quran/surah-${surah}.json`, import.meta.url);
    for (const { id, ar } of JSON.parse(readFileSync(file, 'utf8')).verses) {
      const ends = wordEnds(ar);
      const parts = ends.map((end, index) => ar.slice(index ? ends[index - 1] : 0, end));
      assert.equal(parts.join(''), ar, `${surah}:${id}`);
      assert.ok(parts.every(part => /\p{L}/u.test(part)), `${surah}:${id}`);
    }
  }
});

test('a separate pause mark is revealed with the word before it', () => {
  const text = 'رَيْبَ ۛ فِيهِ';
  assert.deepEqual(wordEnds(text), [text.indexOf('ۛ') + 1, text.length]);
  assert.deepEqual(wordEnds(''), []);
});

test('saved marks drop malformed and repeated verses', () => {
  assert.deepEqual(cleanVerseIds(['2:255', '2:255', '115:1', '1:0', 7, null, '1:287']), ['2:255']);
  assert.deepEqual(cleanVerseIds({ 0: '1:1' }), []);
});

test('memorised verses travel in the backup and older backups still import', () => {
  const settings = { theme: 'dark', arabicSize: 42, translationSize: 17, showBengali: true, showEnglish: true, followAudio: false };
  const old = { version: 1, bookmarks: [], settings };
  assert.deepEqual(parseReadingBackup(JSON.stringify(old)), old);
  const current = { ...old, memorised: ['1:1', '114:6'] };
  assert.deepEqual(parseReadingBackup(JSON.stringify(current)), current);
  for (const memorised of [['0:1'], [5], 'all']) {
    assert.throws(() => parseReadingBackup(JSON.stringify({ ...old, memorised })), /Invalid reading backup/);
  }
});
