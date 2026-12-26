import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { sectionsOf, toCsv } from './exports.js';
import makePdf, { parseFont } from './pdf.js';

const item = (id, displayWord, georgian, definition) => ({ id, displayWord, georgian, definition, partOfSpeech: 'Noun', level: 'B1' });
const words = [item('1', 'reliable', 'საიმედო', 'Able to be trusted, "always"'), item('2', '=cmd', 'ბრძანება', 'x\ny')];
const data = {
  day: { words: words.map((w, i) => ({ item: w, kind: i ? 'Difficult' : 'New' })), reviews: [] },
  set: { words: words.map((w) => ({ item: w, examples: [{ englishText: 'She’s a reliable friend.', georgianTranslation: 'ის საიმედო მეგობარია.' }] })) },
};
const fonts = ['regular', 'bold'].map((n) => new Uint8Array(readFileSync(new URL(`../assets/pdf/${n}.ttf`, import.meta.url))));

test('CSV is UTF-8 that Excel recognises, with quotes, line breaks and formulas made safe', () => {
  const csv = toCsv('2026-12-26', sectionsOf(data));
  assert.deepEqual([...new TextEncoder().encode(csv).slice(0, 3)], [0xef, 0xbb, 0xbf]);
  assert.match(csv, /2026-12-26,New words,reliable,Noun,B1,საიმედო,"Able to be trusted, ""always""",She’s a reliable friend\.,ის საიმედო მეგობარია\.,,\r\n/);
  assert.match(csv, /,'=cmd,.*"x\ny"/s);
});

test('the PDF fonts have every Georgian letter', () => {
  for (const font of fonts.map(parseFont)) for (const c of 'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ„“–—’ˈəθŋ') { assert.ok(font.has(c), c); assert.ok(font.width(font.glyph(c)) > 50, c); }
});

test('a PDF is written, over several pages when it has to be', async () => {
  const many = Array.from({ length: 60 }, () => sectionsOf(data)[0].words[0]);
  const file = await makePdf({ title: 'Saturday 26 December 2026', sections: [{ title: 'New words', words: many }], fonts });
  const text = Buffer.from(file).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.7') && text.endsWith('%%EOF\n'));
  assert.ok(Number(text.match(/\/Count (\d+)/)[1]) > 3);
  const table = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.equal(text.slice(table, table + 4), 'xref');
  if (process.env.PDF) writeFileSync(process.env.PDF, file);
});
