import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { sectionsOf, toCsv } from './exports.js';
import SHEETS, { topicSheet } from '../components/grammar/sheets.js';
import { plainText } from '../components/grammar/grammar.js';
import makePdf, { clean, makeSheetPdf, parseFont } from './pdf.js';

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

test('every grammar sheet becomes a PDF as narrow as a phone, with only letters the fonts have', async () => {
  const [regular] = fonts.map(parseFont);
  for (const sheet of SHEETS) {
    const file = Buffer.from(await makeSheetPdf({ sheet, fonts })).toString('latin1');
    assert.ok(file.startsWith('%PDF-1.7') && file.endsWith('%%EOF\n') && file.includes('/MediaBox [0 0 390 720]'), sheet.key);
    const missing = new Set([...JSON.stringify(sheet)].filter((c) => c !== '\n' && !regular.has(c)));
    assert.deepEqual([...missing], [], sheet.key);
    if (process.env.SHEETS) writeFileSync(`${process.env.SHEETS}/${sheet.key}.pdf`, Buffer.from(file, 'latin1'));
  }
});

test('every sheet has an explanation in both languages and even tables', () => {
  assert.equal(new Set(SHEETS.map((s) => s.key)).size, SHEETS.length);
  for (const s of SHEETS) {
    assert.ok(/[ა-ჰ]/.test(s.titleKa) && /[ა-ჰ]/.test(s.aboutKa) && s.blocks.length > 1, s.key);
    for (const b of s.blocks) assert.ok((b.rows ? b.rows.length > 2 && b.rows.every((r) => r.length === b.rows[0].length && r.length <= 4) : b.lines?.length), `${s.key}: ${b.title}`);
  }
});

const CONTENT = new URL('../../../personal-english-coach/backend/src/PersonalEnglishCoach.Application/Practice/Content/', import.meta.url);
test('every grammar topic becomes a PDF with only letters the fonts have', { skip: !existsSync(CONTENT) && 'the API is not beside the client' }, async () => {
  const read = (path) => JSON.parse(readFileSync(new URL(path, CONTENT), 'utf8'));
  const [regular] = fonts.map(parseFont);
  for (const file of readdirSync(new URL('Topics/', CONTENT))) {
    const topic = read(`Topics/${file}`);
    const sheet = topicSheet({ topic, lesson: topic.lesson, guide: read(`Guides/${file}`) }, plainText);
    assert.deepEqual([...new Set(clean(JSON.stringify(sheet)))].filter((c) => !regular.has(c)), [], file);
    assert.doesNotMatch(JSON.stringify(sheet), /undefined|\{[savotck]:/, file);
    assert.ok(Buffer.from(await makeSheetPdf({ sheet, fonts })).toString('latin1').startsWith('%PDF-1.7'), file);
  }
});
