/**
 * Writes the day's words, or a grammar sheet, as a PDF, with its own Georgian and Latin fonts
 * inside, so it looks the same on every phone and its text can be searched and
 * copied. Georgian letters don't change shape or join, so each character is
 * simply one glyph.
 */
const A4 = [595.28, 841.89];
/** As narrow as a phone, so that nobody has to zoom to read it. */
const PHONE = [390, 720];

export async function loadFonts() {
  const [regular, bold] = await Promise.all([import('../assets/pdf/regular.ttf?url'), import('../assets/pdf/bold.ttf?url')]);
  const read = async ({ default: url }) => { const r = await fetch(url); if (!r.ok) throw new Error('Font missing'); return new Uint8Array(await r.arrayBuffer()); };
  return Promise.all([read(regular), read(bold)]);
}

/** Reads only what is needed from a TrueType file: which glyph a character has, and how wide it is. */
export function parseFont(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tables = {};
  for (let i = 0; i < view.getUint16(4); i += 1) {
    const at = 12 + i * 16;
    tables[String.fromCharCode(...bytes.subarray(at, at + 4))] = view.getUint32(at + 8);
  }
  const unit = 1000 / view.getUint16(tables.head + 18);
  const metrics = view.getUint16(tables.hhea + 34);
  const width = (glyph) => Math.round(view.getUint16(tables.hmtx + 4 * Math.min(glyph, metrics - 1)) * unit);

  const glyphs = new Map();
  for (let i = 0; i < view.getUint16(tables.cmap + 2); i += 1) {
    const at = tables.cmap + view.getUint32(tables.cmap + 8 + i * 8);
    if (view.getUint16(at) !== 4) continue;
    const size = view.getUint16(at + 6);
    for (let s = 0; s < size; s += 2) {
      const end = view.getUint16(at + 14 + s);
      const start = view.getUint16(at + 16 + size + s);
      const delta = view.getUint16(at + 16 + 2 * size + s);
      const offsetAt = at + 16 + 3 * size + s;
      const offset = view.getUint16(offsetAt);
      for (let c = start; c <= end && c !== 0xffff; c += 1) {
        const raw = offset ? view.getUint16(offsetAt + offset + 2 * (c - start)) : c;
        const glyph = raw ? (raw + delta) & 0xffff : 0;
        if (glyph) glyphs.set(c, glyph);
      }
    }
  }
  const ascent = Math.round(view.getInt16(tables.hhea + 4) * unit);
  const descent = Math.round(view.getInt16(tables.hhea + 6) * unit);
  return { bytes, width, ascent, descent, glyph: (char) => glyphs.get(char.codePointAt(0)) ?? glyphs.get(63), has: (char) => glyphs.has(char.codePointAt(0)) };
}

const hex = (n) => n.toString(16).padStart(4, '0').toUpperCase();
/** The fonts have no arrows, and would print a question mark. */
export const clean = (text) => (text ?? '').normalize('NFC').replaceAll('→', '>').replaceAll('←', '<').replace(/\s+/g, ' ').trim();

async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}

function createDocument(fonts, { size: pageSize, margin: MARGIN, bottom: BOTTOM }) {
  const faces = fonts.map((bytes, i) => ({ ...parseFont(bytes), name: `F${i + 1}`, used: new Map() }));
  const [regular, bold] = faces;
  const widthOf = (text, face, size) => [...text].reduce((sum, c) => sum + face.width(face.glyph(c)), 0) * (size / 1000);

  const pages = [];
  let y = 0;
  const newPage = () => { pages.push([]); y = pageSize[1] - MARGIN; };
  const draw = (text, { face = regular, size, x = MARGIN, at = y, gray = 0, page = pages.length - 1 }) => {
    const codes = [...text].map((c) => { const g = face.glyph(c); face.used.set(g, face.has(c) ? c : '?'); return hex(g); }).join('');
    pages[page].push(`BT ${gray} g /${face.name} ${size} Tf ${x.toFixed(2)} ${at.toFixed(2)} Td <${codes}> Tj ET`);
  };
  const lines = (text, face, size, width) => {
    const result = [''];
    for (const word of clean(text).split(' ')) {
      const longer = result.at(-1) ? `${result.at(-1)} ${word}` : word;
      if (widthOf(longer, face, size) <= width) { result[result.length - 1] = longer; continue; }
      if (result.at(-1)) result.push('');
      for (const c of word) { if (widthOf(result.at(-1) + c, face, size) > width) result.push(''); result[result.length - 1] += c; }
    }
    return result.filter(Boolean);
  };
  const paragraph = (text, { face = regular, size, gray = 0, indent = 0, after = 3 }) => {
    for (const line of lines(text, face, size, pageSize[0] - 2 * MARGIN - indent)) {
      if (y - size < BOTTOM) newPage();
      y -= size * 1.38;
      draw(line, { face, size, gray, x: MARGIN + indent });
    }
    y -= after;
  };

  /**
   * Cells wrap inside their column, and a row never breaks over two pages. The heading comes again on every page.
   * @param {string[][]} rows the first one is the heading
   */
  const table = (rows, { size = 9.5 } = {}) => {
    const width = pageSize[0] - 2 * MARGIN;
    const gap = 8;
    // Each column gets room for its longest text, but none so much that the others can't be read.
    const wanted = rows[0].map((_, c) => Math.min(width * 0.5, Math.max(...rows.map((r, i) => widthOf(clean(r[c]), i ? regular : bold, size)))));
    const free = width - gap * (wanted.length - 1);
    const total = wanted.reduce((a, b) => a + b, 0);
    const widths = wanted.map((w) => (w / total) * free);
    const row = (cells, isHead) => {
      const face = isHead ? bold : regular;
      const wrapped = cells.map((c, i) => lines(c, face, size, widths[i]));
      const height = Math.max(1, ...wrapped.map((l) => l.length)) * size * 1.35 + 7;
      if (y - height < BOTTOM) { newPage(); if (!isHead) row(rows[0], true); }
      let x = MARGIN;
      wrapped.forEach((cell, i) => { cell.forEach((line, n) => draw(line, { face, size, gray: isHead ? 0.35 : 0, x, at: y - size * 1.35 * (n + 1) })); x += widths[i] + gap; });
      y -= height;
      pages.at(-1).push(`0.82 G 0.5 w ${MARGIN} ${y.toFixed(2)} m ${pageSize[0] - MARGIN} ${y.toFixed(2)} l S`);
    };
    rows.forEach((r, i) => row(r, i === 0));
    y -= 8;
  };
  const finish = (title) => finishDocument({ title, pages, faces, pageSize, draw, widthOf, MARGIN });
  newPage();
  return { bold, regular, paragraph, table, draw, widthOf, finish, move: (by) => { y -= by; }, need: (height) => { if (y - height < BOTTOM) newPage(); }, place: () => [pages.length, y] };
}

/** Numbers the pages and puts everything into one file. */
async function finishDocument({ title, pages, faces, pageSize, draw, widthOf, MARGIN }) {
  const [regular] = faces;
  pages.forEach((_, i) => {
    const text = `${i + 1} / ${pages.length}`;
    draw(text, { size: 9, gray: 0.45, x: pageSize[0] - MARGIN - widthOf(text, regular, 9), at: 30, page: i });
  });

  // ---- The file itself ----
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [];
  let length = 0;
  const push = (data) => { const bytes = typeof data === 'string' ? encoder.encode(data) : data; parts.push(bytes); length += bytes.length; };
  const object = (id, body) => { offsets[id] = length; push(`${id} 0 obj\n${body}\nendobj\n`); };
  const stream = async (id, data, more = '') => {
    const raw = typeof data === 'string' ? encoder.encode(data) : data;
    const packed = await deflate(raw);
    offsets[id] = length;
    push(`${id} 0 obj\n<< ${more}${packed ? '/Filter /FlateDecode ' : ''}/Length ${(packed ?? raw).length} >>\nstream\n`);
    push(packed ?? raw);
    push('\nendstream\nendobj\n');
  };

  push('%PDF-1.7\n');
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const FIRST_FONT = 4;
  const FIRST_PAGE = FIRST_FONT + faces.length * 5;
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${FIRST_PAGE + i * 2} 0 R`).join(' ')}] >>`);
  const utf16 = (text) => [...Array(text.length).keys()].map((i) => hex(text.charCodeAt(i))).join('');
  object(3, `<< /Title <FEFF${utf16(title)}> /Producer (TaskFlow) >>`);
  for (const [i, face] of faces.entries()) {
    const id = FIRST_FONT + i * 5;
    const name = `TaskFlowPdf-${i ? 'Bold' : 'Regular'}`;
    const used = [...face.used].sort(([a], [b]) => a - b);
    object(id, `<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${id + 1} 0 R] /ToUnicode ${id + 3} 0 R >>`);
    object(id + 1, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${id + 2} 0 R /CIDToGIDMap /Identity /W [${used.map(([g]) => `${g} [${face.width(g)}]`).join(' ')}] >>`);
    object(id + 2, `<< /Type /FontDescriptor /FontName /${name} /Flags 4 /FontBBox [-500 ${face.descent} 1500 ${face.ascent}] /ItalicAngle 0 /Ascent ${face.ascent} /Descent ${face.descent} /CapHeight 714 /StemV ${i ? 140 : 80} /FontFile2 ${id + 4} 0 R >>`);
    const blocks = Array.from({ length: Math.ceil(used.length / 100) }, (_, b) => used.slice(b * 100, b * 100 + 100));
    await stream(id + 3, `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /TaskFlow def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${blocks.map((b) => `${b.length} beginbfchar\n${b.map(([g, c]) => `<${hex(g)}> <${utf16(c)}>`).join('\n')}\nendbfchar`).join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`);
    await stream(id + 4, face.bytes, `/Length1 ${face.bytes.length} `);
  }
  for (const [i, page] of pages.entries()) {
    const id = FIRST_PAGE + i * 2;
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageSize.join(' ')}] /Resources << /Font << ${faces.map((f, k) => `/${f.name} ${FIRST_FONT + k * 5} 0 R`).join(' ')} >> >> /Contents ${id + 1} 0 R >>`);
    await stream(id + 1, page.join('\n'));
  }
  const table = length;
  push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const file = new Uint8Array(length);
  let at = 0;
  parts.forEach((p) => { file.set(p, at); at += p.length; });
  return file;
}

/** @param {{title: string, sections: {title: string, words: object[]}[], fonts: Uint8Array[]}} content */
export default async function makePdf({ title, sections, fonts }) {
  const MARGIN = 48;
  const { bold, regular, paragraph, draw, widthOf, move, need, place, finish } = createDocument(fonts, { size: A4, margin: MARGIN, bottom: 56 });
  paragraph(title, { face: bold, size: 20, after: 2 });
  const count = sections.reduce((n, s) => n + s.words.length, 0);
  paragraph(`${count} ${count === 1 ? 'word' : 'words'}`, { size: 10, gray: 0.4, after: 8 });
  for (const section of sections) {
    need(90);
    move(8);
    paragraph(section.title, { face: bold, size: 13, gray: 0.35, after: 4 });
    section.words.forEach((w, i) => {
      need(70); // a word's heading never stands alone at the end of a page
      const before = place();
      paragraph(`${i + 1}. ${w.word}`, { face: bold, size: 12.5, after: 0 });
      const about = [w.type, w.level].filter(Boolean).join(', ');
      const x = MARGIN + widthOf(clean(`${i + 1}. ${w.word}`), bold, 12.5) + 8;
      const after = place();
      if (after[0] === before[0] && before[1] - after[1] < 20 && x + widthOf(about, regular, 9) < A4[0] - MARGIN) draw(about, { size: 9, gray: 0.45, x });
      if (w.georgian) paragraph(w.georgian, { size: 11.5, indent: 16, after: 0 });
      if (w.definition) paragraph(w.definition, { size: 10, gray: 0.25, indent: 16, after: 2 });
      w.examples.forEach((e) => { paragraph(`• ${e.english}`, { size: 10, indent: 16, after: 0 }); if (e.georgian) paragraph(e.georgian, { size: 9.5, gray: 0.4, indent: 24, after: 1 }); });
      move(7);
    });
  }
  return finish(title);
}

/** @param {{sheet: {title: string, titleKa: string, about: string, aboutKa: string, blocks: object[]}, fonts: Uint8Array[]}} content see sheets.js */
export async function makeSheetPdf({ sheet, fonts }) {
  const { bold, paragraph, table, move, need, finish } = createDocument(fonts, { size: PHONE, margin: 22, bottom: 44 });
  paragraph(sheet.title, { face: bold, size: 18, after: 0 });
  paragraph(sheet.titleKa, { size: 12, gray: 0.35, after: 6 });
  if (sheet.about) paragraph(sheet.about, { size: 10.5 });
  if (sheet.aboutKa) paragraph(sheet.aboutKa, { size: 10.5, gray: 0.25, after: 6 });
  for (const block of sheet.blocks) {
    need(96); // a heading never stands alone at the end of a page
    move(8);
    paragraph(block.title, { face: bold, size: 12.5 });
    if (block.ka) paragraph(block.ka, { size: 10, gray: 0.25 });
    if (block.note) paragraph(block.note, { size: 10, gray: 0.25 });
    if (block.rows) { move(3); table(block.rows); }
    (block.lines ?? []).forEach((line) => paragraph(`• ${line}`, { size: 10, indent: 6 }));
  }
  move(6);
  paragraph('The Georgian in this sheet hasn’t been checked by a native speaker yet.', { size: 8.5, gray: 0.45 });
  return finish(sheet.title);
}
