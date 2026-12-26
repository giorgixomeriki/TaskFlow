/*
 * End-to-end check of the Vocabulary Studio in a real browser, at phone and desktop size.
 *
 *   DEMO_NAME=vocab DEMO_PORTS=10 ./demo-english.sh     (in one terminal)
 *   npm run e2e:vocabulary                              (in client/)
 *
 * It starts by clearing the demo learner's words in that local database, and
 * refuses to run against anything but localhost. SHOTS=<folder> also saves screenshots.
 */
import { execFileSync } from 'node:child_process';
import { openBrowser, sleep } from './browser.mjs';

const BASE = `http://localhost:${5183 + Number(process.env.DEMO_PORTS ?? 10)}`;
const DB = `english_coach_${process.env.DEMO_NAME ?? 'vocab'}`;
const SIZES = { desktop: [1440, 900, false], laptop: [1100, 760, false], phone: [375, 740, true] };
const HOME = '/english/vocabulary';

const sql = (query) => execFileSync('psql', ['-h', 'localhost', '-d', DB, '-Atc', query], { encoding: 'utf8' }).trim();
const problems = [];
const check = (ok, what) => { console.log(`${ok ? '  ok  ' : ' FAIL '} ${what}`); if (!ok) problems.push(what); };

sql('delete from vocabulary_plan_entries; delete from vocabulary_plan_settings; delete from vocabulary_assessments; delete from vocabulary_review_attempts; delete from vocabulary_collections; delete from user_vocabularies; delete from vocabulary_words where owner_user_id is not null;');

const browser = await openBrowser({ base: BASE, sizes: SIZES, shots: process.env.SHOTS });
const { send, evaluate, waitFor, button, click, type, press, open, resize, shot, consoleErrors, currentSize } = browser;

const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const count = async () => Number((await text('.vs-tools [role=status]')).replace(/[^0-9]/g, ''));
const settled = () => waitFor("document.querySelector('.vs-list')?.getAttribute('aria-busy') === 'false' && !!document.querySelector('.vs-item[data-id]')", 'the list');
const first = () => evaluate("[...document.querySelectorAll('.vs-item[data-id]')].sort((a, b) => a.offsetTop - b.offsetTop)[0].querySelector('b').innerText");
/** Waits for what a change should leave in the database. */
const becomes = async (query, value, what) => {
  let last;
  for (let i = 0; i < 80; i += 1) { last = sql(query); if (last === value) break; await sleep(60); }
  check(last === value, last === value ? what : `${what} (${last} instead of ${value})`);
};
const search = async (value) => { await type('.vs-search input', value); await waitFor(`new URLSearchParams(location.search).get('search') === ${value ? JSON.stringify(value) : 'null'}`); await sleep(150); await waitFor("document.querySelector('.vs-list')?.getAttribute('aria-busy') !== 'true'"); };
const openedWord = () => waitFor("document.querySelector('.vs-panel textarea') && document.querySelector('.vs-panel h2').innerText", 'an open word');
const layout = async (where) => {
  const found = JSON.parse(await evaluate(`(() => {
    const studio = document.querySelector('.vs');
    const visible = [...studio.querySelectorAll('button, select, input:not([type=checkbox]), a')].filter((b) => b.offsetParent && b.checkVisibility() && b.getBoundingClientRect().width);
    const small = ${currentSize() === 'phone'} ? visible.filter((b) => b.getBoundingClientRect().height < 39 && !b.closest('p, table, h3, .vs-tabs')).map((b) => b.innerText || b.getAttribute('aria-label')) : [];
    const nameless = visible.filter((b) => b.tagName === 'BUTTON' && !b.innerText.trim() && !b.getAttribute('aria-label')).length;
    return JSON.stringify({ wide: document.documentElement.scrollWidth > innerWidth + 1, tall: studio.getBoundingClientRect().bottom > innerHeight + 1, small: [...new Set(small)], nameless });
  })()`));
  const { wide, tall, small, nameless } = found;
  if (wide || tall || small.length || nameless) check(false, `${currentSize()}: layout of ${where}: ${JSON.stringify(found)}`);
};

/** Answers whatever question is on screen, right or wrong, using the word data the page itself got. */
async function play({ missFirst = false, shots = [] } = {}) {
  let missed = !missFirst;
  const seen = new Set();
  for (let step = 0; step < 120; step += 1) {
    await waitFor("!!document.querySelector('.vs-play') || !!document.querySelector('.vs-page h1, .vs-page h2')");
    if (!(await evaluate("!!document.querySelector('.vs-play')"))) return seen;
    const before = await text('.vs-play .vs-row .vs-muted');
    const kind = await evaluate(`(() => { const q = document.querySelector('.vs-play'); return q.querySelector('.vs-rates') || ${button('Show the answer')} ? 'card' : q.querySelector('.vs-match') ? 'match' : q.querySelector('.vs-tray') ? 'tiles' : q.querySelector('textarea') ? 'write' : q.querySelector('.vs-answers') ? 'choose' : q.querySelector('form') ? 'type' : 'intro'; })()`);
    if (!seen.has(kind)) { seen.add(kind); await layout(`practice: ${kind}`); if (shots.includes(kind)) await shot(`practice-${kind}`); }
    if (kind === 'intro') await click('Next');
    else if (kind === 'write') await click('Skip');
    else if (kind === 'card') { await click('Show the answer'); await click(missed ? 'Good' : 'Forgot'); missed = true; } else if (kind === 'match') {
      const pairs = JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('.vs-match > div:first-child button')].map((b) => b.innerText))"));
      for (const word of pairs) {
        for (let i = 0; i < pairs.length; i += 1) {
          const done = await evaluate(`(() => { const [l, r] = document.querySelectorAll('.vs-match > div'); const w = [...l.children].find((b) => b.innerText === ${JSON.stringify(word)}); if (!w || w.disabled) return true; w.click(); return false; })()`);
          if (done) break;
          await sleep(15);
          await evaluate(`document.querySelectorAll('.vs-match > div')[1].children[${i}].click()`);
          await sleep(15);
        }
      }
    } else {
      const wasMissed = missed;
      if (kind === 'choose') await evaluate("document.querySelector('.vs-answers button').click()");
      else if (kind === 'type') await click('I don’t know');
      else await click('Show me');
      await waitFor("!!document.querySelector('.vs-verdict')", 'a verdict');
      if (shots.includes('verdict') && !seen.has('verdict')) { seen.add('verdict'); await layout('verdict'); await shot('practice-verdict'); }
      missed = wasMissed || true;
      await click('Continue');
    }
    await waitFor(`!document.querySelector('.vs-play') || document.querySelector('.vs-play .vs-row .vs-muted').innerText !== ${JSON.stringify(before)}`, `the step after ${before}`);
  }
  throw new Error('The practice never ended');
}

try {
  await Promise.all([send('Page.enable'), send('Runtime.enable')]);
  await resize('desktop');
  await open('/login');
  await waitFor("!!document.querySelector('input[type=password]')");
  await type('input[type=email]', 'demo@example.com');
  await type('input[type=password]', 'Demo-Learner-1');
  await evaluate("document.querySelector('input[type=password]').form.requestSubmit()");
  await waitFor("location.pathname !== '/login'", 'login');

  // ---- Finding words ----
  await open(HOME);
  await settled();
  const total = await count();
  check(total > 7000, `the whole library is listed (${total})`);
  check((await evaluate("document.querySelectorAll('.vs-item').length")) < 60, 'only the rows on screen are rendered');
  await layout('the list');
  await shot('list');

  await search('გადაწყვეტილება');
  check((await first()) === 'decision', 'Georgian search finds the main word first');
  await search('desicion');
  check((await text('.vs-tools')).includes('Did you mean'), 'a typo is understood');
  await search('gave up');
  check((await first()) === 'give up', 'other forms of a word are found');
  await search('give');
  await shot('search');
  check((await first()) === 'give', 'a common word comes first in its own search');
  await search('zzqqzz');
  await waitFor(`!!${button('Add “zzqqzz”')}`, 'the empty state');
  await search('');
  await waitFor("location.search === ''");

  // ---- Filters combine, and survive opening a word ----
  await settled();
  await evaluate("[...document.querySelectorAll('.vs-levels button')].find((b) => b.innerText.startsWith('B1')).click()");
  await sleep(300);
  await evaluate("[...document.querySelectorAll('.vs-choice')].find((b) => /^Phrasal verb\\n/.test(b.innerText)).click()");
  await waitFor("location.search === '?level=B1&type=PhrasalVerb'");
  await settled();
  await sleep(200);
  const filtered = await count();
  check(filtered > 20 && filtered < 400, `two filters together give fewer words (${filtered})`);
  await evaluate("document.querySelector('.vs-list').scrollTop = 54 * 30");
  await sleep(300);
  const place = await evaluate("document.querySelector('.vs-list').scrollTop");
  await evaluate("[...document.querySelectorAll('.vs-item[data-id]')].find((r) => r.offsetTop >= 54 * 33).querySelector('.vs-open').click()");
  const opened = await openedWord();
  check(await evaluate("location.search === '?level=B1&type=PhrasalVerb' && location.pathname.length > 40"), 'an open word keeps the filters in the address');
  await layout('an open word');
  await shot('word');
  await press('ArrowRight');
  await waitFor(`document.querySelector('.vs-panel h2')?.innerText !== ${JSON.stringify(opened)}`, 'the next word');
  await press('ArrowLeft');
  await waitFor(`document.querySelector('.vs-panel h2')?.innerText === ${JSON.stringify(opened)}`, 'the previous word');
  check(true, 'arrow keys move through the list');
  await evaluate('history.back()');
  await waitFor("!document.querySelector('.vs-panel')");
  await sleep(150);
  const back = await evaluate("document.querySelector('.vs-list').scrollTop");
  check(await evaluate("location.search === '?level=B1&type=PhrasalVerb'") && Math.abs(back - place) < 3, `Back closes the word and keeps filters and position (${place}, ${back})`);
  await evaluate('history.forward()');
  await openedWord();
  await send('Page.reload');
  await openedWord();
  await settled();
  check((await text('.vs-panel h2')) === opened && (await count()) === filtered, 'a reload shows the same word in the same list');
  check(await evaluate("!!document.querySelector('.vs-item.is-open')"), 'and the list is at that word');
  await evaluate(`document.querySelector('.vs-tab[href$="/practice"]').click()`);
  await waitFor("location.pathname.endsWith('/practice')");
  await evaluate('history.back()');
  await openedWord();
  check(await evaluate("location.search === '?level=B1&type=PhrasalVerb'"), 'and it survives leaving the page');

  // ---- One word ----
  await click('Add to My Words');
  await waitFor("document.querySelector('.vs-panel').innerText.includes('Next review')", 'the word to be added');
  await type('#vs-note', 'From a podcast');
  await click('Save note');
  await waitFor("!document.querySelector('.vs-panel').innerText.includes('Save note')");
  check(sql('select personal_note from user_vocabularies') === 'From a podcast', 'a note is saved');
  await press('d');
  await press('s');
  await becomes("select status from vocabulary_assessments", 'Difficult', 'a key marks a word as difficult');
  await becomes('select count(*) from vocabulary_collection_words', '1', 'and another saves it');

  // ---- What I say about a word is apart from reviews and My Words ----
  const review = 'select next_review_at, review_count, stability, is_active from user_vocabularies';
  const scheduled = sql(review);
  await press('1');
  await becomes('select status from vocabulary_assessments', 'Known', 'a number key sets how well a word is known');
  await waitFor("document.querySelector('.vs-panel').innerText.includes('Your reviews haven’t shown that yet')", 'the difference between saying and showing');
  check(sql(review) === scheduled, 'which leaves its reviews as they were');
  await press('u');
  await becomes('select status from vocabulary_assessments', 'Difficult', 'undo brings the earlier status back');
  await layout('the word with its status');
  await shot('word-status');
  await click('Remove from My Words');
  await becomes('select is_active from user_vocabularies', 'f', 'one click removes a word from My Words');
  check(sql('select personal_note from user_vocabularies') === 'From a podcast', 'and keeps its note and history');
  await click('Undo');
  await becomes('select is_active from user_vocabularies', 't', 'and Undo puts it back');
  await click('Close (Esc)');
  await waitFor("!document.querySelector('.vs-panel')");

  await sleep(300); // closing the word makes the rows lower again
  const rowPlace = await evaluate("document.querySelector('.vs-list').scrollTop");
  const target = JSON.parse(await evaluate(`(() => { const list = document.querySelector('.vs-list').getBoundingClientRect(); const row = [...document.querySelectorAll('.vs-item[data-id]')].find((r) => r.getBoundingClientRect().top > list.top + 60 && r.querySelector('select').value === 'NotAssessed'); return JSON.stringify([row.dataset.id, row.querySelector('b').innerText]); })()`));
  await evaluate(`(() => { const el = document.querySelector('[data-id="${target[0]}"] select'); el.value = 'Familiar'; el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await becomes("select count(*) from vocabulary_assessments where status = 'Familiar'", '1', 'a status can be set in the list');
  await click(`Add ${target[1]} to My Words`);
  await becomes('select count(*) from user_vocabularies where is_active', '2', 'one click in the list adds a word');
  await click(`Remove ${target[1]} from My Words`);
  await becomes('select count(*) from user_vocabularies where is_active', '1', 'and one click removes it');
  const [placeNow, addressNow] = JSON.parse(await evaluate("JSON.stringify([document.querySelector('.vs-list').scrollTop, location.search])"));
  check(Math.abs(placeNow - rowPlace) < 1 && new URLSearchParams(addressNow).get('type') === 'PhrasalVerb' && new URLSearchParams(addressNow).get('level') === 'B1', `the list stays where it was (${rowPlace}, ${placeNow}, ${addressNow})`);

  // ---- Leaving before the server has answered ----
  const network = (latency) => send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: -1, uploadThroughput: -1 });
  await send('Network.enable');
  await evaluate("document.querySelector('.vs-list').scrollTop = 0"); // where a reload starts
  await sleep(400);
  const rows = JSON.parse(await evaluate("(() => { const list = document.querySelector('.vs-list').getBoundingClientRect(); return JSON.stringify([...document.querySelectorAll('.vs-item[data-id]')].filter((r) => r.getBoundingClientRect().top > list.top && r.querySelector('select').value === 'NotAssessed' && r.querySelector('[aria-label^=Add]')).slice(0, 3).map((r) => r.dataset.id)); })()"));
  const press3 = `(() => {
    const row = (i) => document.querySelector('[data-id="' + ${JSON.stringify(rows)}[i] + '"]');
    const toggle = (i) => row(i).querySelector('[aria-label$="My Words"]').click();
    const select = row(1).querySelector('select'); select.value = 'Known'; select.dispatchEvent(new Event('change', { bubbles: true }));
    toggle(0);
    return new Promise((done) => setTimeout(() => { toggle(0); toggle(1); toggle(2); toggle(2); toggle(2); row(2).querySelector('[aria-label^=Save]').click(); setTimeout(() => done(document.querySelector('.vs-save').innerText), 20); }, 60));
  })()`;
  const stored = () => sql(`select coalesce(string_agg(w.n || ':' || coalesce(a.status, '-') || ':' || coalesce(u.is_active, false) || ':' || (c.vocabulary_word_id is not null), ' ' order by w.n), '') from (values ('${rows[0]}'::uuid, 0), ('${rows[1]}', 1), ('${rows[2]}', 2)) w(id, n) left join vocabulary_assessments a on a.vocabulary_word_id = w.id left join user_vocabularies u on u.vocabulary_word_id = w.id left join vocabulary_collection_words c on c.vocabulary_word_id = w.id`);
  const wanted = '0:-:false:false 1:Known:true:false 2:-:true:true';
  const arrives = async (what) => { for (let i = 0; i < 160 && stored() !== wanted; i += 1) await sleep(60); check(stored() === wanted, stored() === wanted ? what : `${what} (${stored()})`); };
  await network(700);
  check((await evaluate(press3)) === 'Saving…', 'a change that is on its way says “Saving…”');
  await send('Page.reload');
  await network(0); // the development server sends hundreds of files
  await sleep(100);
  await settled();
  const shows = "JSON.stringify(" + JSON.stringify(rows) + ".map((id) => { const r = document.querySelector('[data-id=\"' + id + '\"]'); return [r?.querySelector('select')?.value, !!r?.querySelector('[aria-label^=\"Remove\"][aria-label$=\"My Words\"]')]; }))";
  await waitFor(`!!document.querySelector('[data-id="${rows[0]}"]')`, 'the same words after the reload');
  check((await evaluate(shows)) === JSON.stringify([['NotAssessed', false], ['Known', true], ['NotAssessed', true]]), 'after an immediate reload the list shows the changes');
  await arrives('and every one of them is saved, quick repeated clicks included');
  await waitFor("document.querySelector('.vs-save').innerText === '' && !Object.keys(localStorage).some((k) => k.startsWith('vocab-changes:'))", 'nothing left to save');

  sql(`delete from vocabulary_assessments where vocabulary_word_id = '${rows[1]}'`);
  sql(`delete from user_vocabularies where vocabulary_word_id in ('${rows.join("','")}')`);
  sql(`delete from vocabulary_collection_words where vocabulary_word_id = '${rows[2]}'`);
  await open(`${HOME}?level=B1&type=PhrasalVerb`);
  await settled();
  await waitFor(`!!document.querySelector('[data-id="${rows[2]}"]')`);
  await evaluate(press3);
  await send('Page.navigate', { url: 'about:blank' }); // closed, more or less
  await sleep(2500);
  check(stored().startsWith('0:-:false:false 1:Known:true'), `a closed page still saves statuses and My Words (${stored()})`);
  await network(0);
  await open(`${HOME}?level=B1&type=PhrasalVerb`);
  await settled();
  await arrives('and the next visit sends the rest');
  await evaluate("document.querySelector('.vs-list').scrollTop = 0");
  sql(`delete from vocabulary_assessments where vocabulary_word_id = '${rows[1]}'`);
  sql(`delete from user_vocabularies where vocabulary_word_id in ('${rows.join("','")}')`);
  sql(`delete from vocabulary_collection_words where vocabulary_word_id = '${rows[2]}'`);
  await waitFor("document.querySelector('.vs-save').innerText === ''");
  await open(`${HOME}?level=B1&type=PhrasalVerb`);
  await settled();

  // ---- Many words at once ----
  await click('Select');
  await waitFor(`!!${button('Select the')}`);
  const onScreen = Number((await text('.vs-bulk')).match(/Select the (\d+) on screen/)[1]);
  await click('Select the');
  await waitFor(`document.querySelector('.vs-bulk').innerText.includes('${onScreen} words selected')`);
  check(onScreen > 5 && onScreen < 30, `the words on screen can be selected (${onScreen})`);
  await click('Select all');
  await waitFor(`document.querySelector('.vs-bulk').innerText.includes('${filtered} words selected')`, 'every result to be selected');
  check(true, `which is not the same as every result (${filtered})`);
  await layout('selecting');
  await shot('select-all');
  const earlier = sql('select vocabulary_word_id, status from vocabulary_assessments order by 1');
  const bulk = (status) => evaluate(`(() => { const el = document.querySelector('.vs-bulk select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, '${status}'); el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await bulk('Known');
  if (filtered >= 200) await click('Change');
  await becomes("select count(*) from vocabulary_assessments where status = 'Known'", String(filtered), 'all of them can be marked at once');
  await click('Undo');
  await becomes('select count(*) from vocabulary_assessments', '2', 'and that can be undone at once');
  check(sql('select vocabulary_word_id, status from vocabulary_assessments order by 1') === earlier, 'down to the statuses they had before');

  // ---- Quick sort ----
  await open(`${HOME}/sort?level=B1&type=PhrasalVerb&size=20`);
  await waitFor(`!!${button('Start with 20 words')}`);
  await layout('quick sort settings');
  await shot('sort-setup');
  await click('Start with 20 words');
  const card = () => waitFor("document.querySelector('.vs-sort-card h1')?.innerText", 'a word to sort');
  const sorted = [await card()];
  check(!(await text('.vs-sort-card')).match(/[ა-ჰ]/), 'the translation is hidden at first');
  await press(' ');
  await waitFor("/[ა-ჰ]/.test(document.querySelector('.vs-sort-card').innerText)", 'the meaning');
  await layout('quick sort');
  await shot('sort');
  for (const key of ['1', '2', '3', '4', '5']) {
    const now = await card();
    await press(key);
    await waitFor(`document.querySelector('.vs-sort-card h1')?.innerText !== ${JSON.stringify(now)}`, 'the next word');
    sorted.push(await card());
  }
  await becomes("select string_agg(n::text, ',') from (select count(*) n from vocabulary_assessments group by status order by status) x", '2,2,1,1,1', 'five keys sort five words');
  await becomes('select count(*) from user_vocabularies where is_active', '2', 'only the word to learn joins My Words');
  await press('u');
  await waitFor(`document.querySelector('.vs-sort-card h1')?.innerText === ${JSON.stringify(sorted[4])}`, 'undo to return to the word');
  await becomes('select count(*) from vocabulary_assessments', '6', 'undo takes the last decision back');
  await press('ArrowRight');
  await waitFor(`document.querySelector('.vs-sort-card h1')?.innerText === ${JSON.stringify(sorted[5])}`, 'skipping');
  await press('ArrowLeft');
  await waitFor(`document.querySelector('.vs-sort-card h1')?.innerText === ${JSON.stringify(sorted[4])}`, 'going back');
  check(true, 'words can be skipped and returned to');
  await send('Page.reload');
  await waitFor(`document.querySelector('.vs-sort-card h1')?.innerText === ${JSON.stringify(sorted[4])}`, 'the same word after a reload');
  check(true, 'a reload continues at the same word');
  await open(`${HOME}/sort?level=B1&type=PhrasalVerb&size=20`);
  await waitFor(`!!${button('Continue')}`);
  await click('Continue');
  check((await card()) === sorted[4], 'so does coming back later');

  await evaluate("(() => { const key = Object.keys(localStorage).find((k) => k.startsWith('vocab-sort:')); localStorage.setItem('vocab-sort:someone-else', localStorage.getItem(key)); localStorage.removeItem(key); localStorage.setItem('was', key); })()");
  await open(`${HOME}/sort?level=B1&type=PhrasalVerb&size=20`);
  await waitFor(`!!${button('Start with 20 words')}`);
  check(!(await evaluate(`!!${button('Continue')}`)), 'a session of another account on this device is not offered');
  await evaluate("(() => { const key = localStorage.getItem('was'); localStorage.setItem(key, localStorage.getItem('vocab-sort:someone-else')); localStorage.removeItem('vocab-sort:someone-else'); localStorage.removeItem('was'); })()");
  await send('Page.reload');
  await waitFor(`!!${button('Continue')}`);
  await click('Continue');
  await card();

  await send('Network.enable');
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await press('1');
  await press('2');
  await waitFor("document.querySelector('.vs-sort [role=alert]')?.innerText.includes('not saved yet')", 'a notice about answers that wait');
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await becomes('select count(*) from vocabulary_assessments', '8', 'answers given without a connection are saved when it is back');
  consoleErrors.length = 0; // the failed requests were on purpose
  for (let i = 0; i < 20 && (await evaluate("!!document.querySelector('.vs-sort-card')")); i += 1) { await press('ArrowRight'); await sleep(40); }
  await waitFor(`!!${button('Go through the skipped ones')}`, 'the end');
  await layout('the end of quick sort');
  await shot('sort-end');
  await click('Sort more words');
  await waitFor(`!!${button('Start with 20 words')}`);
  await click('Start with 20 words');
  check(!sorted.slice(0, 4).includes(await card()), 'words that were assessed are not shown again');

  // ---- Filters for all of this ----
  const listed = async (query) => { await open(`${HOME}?${query}`); await waitFor("document.querySelector('.vs-tools [role=status]')?.innerText.includes('word')"); return count(); };
  const known = Number(sql("select count(*) from vocabulary_assessments where status = 'Known'"));
  check((await listed('status=Known')) === known && (await listed('status=NotAssessed')) === total - 8 && (await listed('state=Unseen')) === total - 2 && (await listed('stage=Retained')) === 0, 'the filters agree with the database');
  await open(`${HOME}?level=B1&type=PhrasalVerb`);
  await settled();

  // ---- Collections ----
  await click('Select');
  await waitFor("!!document.querySelector('.vs-item[data-id] input')");
  for (let i = 0; i < 6; i += 1) { await evaluate(`document.querySelectorAll('.vs-item[data-id] input')[${i}].click()`); await sleep(20); }
  await shot('select');
  await evaluate("document.querySelector('.vs-bulk summary').click()");
  await click('Add to collection');
  await waitFor("!!document.querySelector('dialog[open]')");
  await type('dialog input', 'Podcast words');
  await click('Create');
  await waitFor("document.querySelector('.vs-toast')?.innerText.includes('6 words')", 'the new collection');
  await click('Close');
  await open(`${HOME}/collections`);
  await waitFor("document.body.innerText.includes('Podcast words') && document.body.innerText.includes('B1 essentials')");
  await sleep(700);
  await layout('collections');
  await shot('collections');

  // ---- An own word ----
  await open(`${HOME}?search=brain fog`);
  await waitFor("!!document.querySelector('.vs-empty, .vs-item[data-id]')");
  await click('Add word');
  await waitFor("!!document.querySelector('dialog[open]')");
  await evaluate(`(() => { const set = (el, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }; const [a, b] = document.querySelectorAll('dialog input'); set(a, 'brain fog'); set(b, 'გონების დაბინდვა'); set(document.querySelector('dialog textarea'), 'I had brain fog after the flight.'); })()`);
  await click('Add to My Words');
  await waitFor("document.querySelector('.vs-panel h2')?.innerText === 'brain fog'", 'the own word');
  check(sql('select count(*) from vocabulary_words where owner_user_id is not null') === '1', 'an own word is added and opened');

  // ---- Practice ----
  await open(`${HOME}/practice`);
  await waitFor(`!!${button('Start')}`);
  await layout('practice setup');
  await shot('practice');
  await open(`${HOME}/practice?mode=New&size=5&activity=learn&start=1`);
  const kinds = await play({ shots: ['intro', 'choose', 'type', 'tiles', 'verdict'] });
  check(['intro', 'choose', 'type', 'write'].every((k) => kinds.has(k)), `learning goes from meeting a word to using it (${[...kinds].join(', ')})`);
  await layout('results');
  await shot('results');
  check(Number(sql('select count(*) from vocabulary_review_attempts')) === 5, 'each learned word got one scheduled review');

  await open(`${HOME}/practice?mode=Known&size=5&activity=meaning&start=1`);
  await waitFor("!!document.querySelector('.vs-play')", 'the check of known words');
  await play();
  check(true, 'words marked as known can be checked');

  const attempts = () => sql('select count(*) from vocabulary_review_attempts');
  const before = attempts();
  for (const game of ['meaning', 'match', 'synonym', 'antonym', 'phrasal', 'collocation', 'context', 'definition', 'letters', 'sentence', 'spell', 'repeat']) {
    await open(`${HOME}/practice?mode=Random&size=5&activity=${game}&start=1`);
    await waitFor("!!document.querySelector('.vs-play')", `the game ${game}`);
    if (['match', 'letters', 'phrasal'].includes(game)) await shot(`game-${game}`);
    await play();
  }
  check(attempts() === before, 'twelve games play to the end and leave the review schedule alone');
  for (const recall of ['type', 'gap', 'cardsBack', 'mixed']) {
    await open(`${HOME}/practice?mode=Random&size=5&activity=${recall}&start=1`);
    await waitFor("!!document.querySelector('.vs-play')", `the activity ${recall}`);
    await play();
  }
  await open(`${HOME}/practice?mode=Review&size=10&activity=cards&start=1`);
  await waitFor("!!document.querySelector('.vs-play') ");
  await play({ shots: ['card'] });
  check(Number(attempts()) > Number(before), 'flashcards of due words are reviews');
  await open(`${HOME}/practice?mode=Difficult&size=5&activity=battle&start=1`);
  await waitFor("document.querySelector('.vs-play')?.innerText.includes('beaten')", 'the battle');
  check(true, 'the battle starts with a difficult word');
  await open(`${HOME}/practice?mode=Random&size=5&activity=sprint&start=1`);
  await waitFor("document.querySelector('.vs-play')?.innerText.includes(' s, ')", 'the sprint');
  await press('1');
  await sleep(700);
  check((await evaluate("document.querySelectorAll('.vs-answers button:not(:disabled)').length")) > 2, 'the sprint moves on by itself');

  await open(`${HOME}/progress`);
  await waitFor("document.body.innerText.includes('By level')");
  await layout('progress');
  await shot('progress');

  // ---- Light colours and examples in the list ----
  await open(`${HOME}?level=B1`);
  await settled();
  await evaluate("localStorage.setItem('vocab-prefs', JSON.stringify({ theme: 'light', view: 'detailed' }))");
  await send('Page.reload');
  await settled();
  await evaluate("document.querySelector('.vs-item[data-id] .vs-open').click()");
  await openedWord();
  await layout('light and detailed');
  await shot('light');
  await open(`${HOME}/progress`);
  await waitFor("document.body.innerText.includes('By level')");
  await shot('progress-light');
  await evaluate("localStorage.removeItem('vocab-prefs')");

  // ---- Smaller screens ----
  for (const name of ['laptop', 'phone']) {
    await resize(name);
    await open(HOME);
    await settled();
    await sleep(300);
    await layout('the list');
    await shot('list');
    await click('Filters');
    await waitFor("!!document.querySelector('.vs-rail.is-shown')");
    await layout('filters');
    await shot('filters');
    await evaluate("[...document.querySelectorAll('.vs-rail .vs-choice')].find((b) => b.innerText.startsWith('Idioms')).click()");
    await waitFor("location.search === '?type=Idiom' && !document.querySelector('.vs-rail.is-shown')");
    await settled();
    await evaluate("document.querySelector('.vs-list').scrollTop = 900");
    await sleep(250);
    await evaluate("[...document.querySelectorAll('.vs-item[data-id]')].find((r) => r.offsetTop >= 950).querySelector('.vs-open').click()");
    await openedWord();
    await layout('an open word');
    await shot('word');
    await evaluate('history.back()');
    await waitFor("!document.querySelector('.vs-panel')");
    await sleep(150);
    check(await evaluate("location.search === '?type=Idiom' && Math.abs(document.querySelector('.vs-list').scrollTop - 900) < 3"), `${name}: Back returns to the same place in the list`);
    await open(`${HOME}?status=NotAssessed`);
    await settled();
    await click('Select');
    await waitFor(`!!${button('Select the')}`);
    await click('Select the');
    await layout('selecting');
    await shot('select');
    await open(`${HOME}/sort?size=20`);
    await waitFor(`!!${button('Start with 20 words')}`);
    await layout('quick sort settings');
    await shot('sort-setup');
    await click('Start with 20 words');
    const word = await waitFor("document.querySelector('.vs-sort-card h1')?.innerText", 'a word to sort');
    await click('Translation');
    await click('Definition');
    await layout('quick sort');
    check(await evaluate("(() => { const all = [...document.querySelectorAll('.vs-decisions button, .vs-sort-nav button')]; return all.every((b) => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.height >= 36; }); })()"), `${name}: every answer is on screen without scrolling`);
    await shot('sort');
    await click('Looks familiar');
    await waitFor(`document.querySelector('.vs-sort-card h1')?.innerText !== ${JSON.stringify(word)}`, 'the next word');
    for (const page of ['practice', 'collections', 'progress']) {
      await open(`${HOME}/${page}`);
      await waitFor("!!document.querySelector('.vs-page h1')");
      await sleep(400);
      await layout(page);
      await shot(page);
    }
    await open(`${HOME}/practice?mode=Random&size=5&activity=mixed&start=1`);
    await play({ shots: ['type', 'verdict'] });
  }
  check(consoleErrors.length === 0, `no errors in the browser console${consoleErrors.length ? `: ${[...new Set(consoleErrors)].slice(0, 3).join(' | ')}` : ''}`);
} catch (error) {
  check(false, error.message);
  await shot('failure').catch(() => {});
} finally {
  await browser.close();
}
console.log(problems.length ? `\n${problems.length} problem(s)` : '\nEverything passed');
process.exit(problems.length ? 1 : 0);
