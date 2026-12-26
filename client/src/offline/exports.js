import { TYPES, shortGeorgian } from '../components/vocab/words.js';

const EXAMPLES = 2;

/** @returns {{title: string, words: {word, type, level, georgian, definition, examples: {english, georgian}[]}[]}[]} the day as it is printed: planned words, then reviews */
export function sectionsOf({ day, set }) {
  const byId = new Map(set.words.map((w) => [w.item.id, w]));
  const describe = ({ item }) => ({
    word: item.displayWord, type: TYPES[item.partOfSpeech] ?? item.partOfSpeech, level: item.level, georgian: shortGeorgian(item.georgian ?? ''), definition: item.definition ?? '',
    examples: (byId.get(item.id)?.examples ?? []).slice(0, EXAMPLES).map((e) => ({ english: e.englishText, georgian: e.georgianTranslation ?? '' })),
  });
  const of = (kind) => day.words.filter((w) => w.kind === kind).map(describe);
  return [['New words', of('New')], ['Difficult words', of('Difficult')], ['Words to repeat', of('Review')], ['Scheduled reviews', day.reviews.map(describe)]]
    .filter(([, words]) => words.length).map(([title, words]) => ({ title, words }));
}

/** Spreadsheets run cells that start like this as formulas; a leading apostrophe makes them plain text. */
const cell = (text) => { const safe = /^[=+@\t\r]/.test(text) ? `'${text}` : text; return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe; };

/** Starts with a byte order mark, which is how Excel recognises UTF-8 and shows Georgian. */
export function toCsv(date, sections) {
  const header = ['Date', 'List', 'Word', 'Type', 'Level', 'Georgian', 'Definition', 'Example 1', 'Example 1 in Georgian', 'Example 2', 'Example 2 in Georgian'];
  const rows = sections.flatMap(({ title, words }) => words.map((w) => [date, title, w.word, w.type, w.level, w.georgian, w.definition, ...[0, 1].flatMap((i) => [w.examples[i]?.english ?? '', w.examples[i]?.georgian ?? ''])]));
  return `\ufeff${[header, ...rows].map((row) => row.map((c) => cell(String(c ?? ''))).join(',')).join('\r\n')}\r\n`;
}

function save(blob, name) {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

export const saveCsv = (date, data) => save(new Blob([toCsv(date, sectionsOf(data))], { type: 'text/csv;charset=utf-8' }), `words-${date}.csv`);

export async function savePdf(date, title, data) {
  const { default: makePdf, loadFonts } = await import('./pdf.js');
  save(new Blob([await makePdf({ title, sections: sectionsOf(data), fonts: await loadFonts() })], { type: 'application/pdf' }), `words-${date}.pdf`);
}

/** @param {string} name of the file, without its ending */
export async function saveSheetPdf(name, sheet) {
  const { makeSheetPdf, loadFonts } = await import('./pdf.js');
  save(new Blob([await makeSheetPdf({ sheet, fonts: await loadFonts() })], { type: 'application/pdf' }), `${name}.pdf`);
}
