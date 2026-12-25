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

const BASE = 'http://localhost:5193';
const DB = 'english_coach_vocab';
const SIZES = { desktop: [1440, 900, false], laptop: [1100, 760, false], phone: [375, 740, true] };
const HOME = '/english/vocabulary';

const sql = (query) => execFileSync('psql', ['-h', 'localhost', '-d', DB, '-Atc', query], { encoding: 'utf8' }).trim();
const problems = [];
const check = (ok, what) => { console.log(`${ok ? '  ok  ' : ' FAIL '} ${what}`); if (!ok) problems.push(what); };

sql('delete from vocabulary_review_attempts; delete from vocabulary_collections; delete from user_vocabularies; delete from vocabulary_words where owner_user_id is not null;');

const browser = await openBrowser({ base: BASE, sizes: SIZES, shots: process.env.SHOTS });
const { send, evaluate, waitFor, button, click, type, press, open, resize, shot, consoleErrors, currentSize } = browser;

const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const count = async () => Number((await text('.vs-tools [role=status]')).replace(/[^0-9]/g, ''));
const settled = () => waitFor("document.querySelector('.vs-list')?.getAttribute('aria-busy') === 'false' && !!document.querySelector('.vs-item[data-id]')", 'the list');
const first = () => evaluate("[...document.querySelectorAll('.vs-item[data-id]')].sort((a, b) => a.offsetTop - b.offsetTop)[0].querySelector('b').innerText");
const search = async (value) => { await type('.vs-search input', value); await waitFor(`new URLSearchParams(location.search).get('search') === ${value ? JSON.stringify(value) : 'null'}`); await sleep(150); await waitFor("document.querySelector('.vs-list')?.getAttribute('aria-busy') !== 'true'"); };
const openedWord = () => waitFor("document.querySelector('.vs-panel textarea') && document.querySelector('.vs-panel h2').innerText", 'an open word');
const layout = async (where) => {
  const found = JSON.parse(await evaluate(`(() => {
    const studio = document.querySelector('.vs');
    const visible = [...studio.querySelectorAll('button, select, input:not([type=checkbox]), a')].filter((b) => b.offsetParent && b.getBoundingClientRect().width);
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
  await evaluate("document.querySelectorAll('.vs-tab')[1].click()");
  await waitFor("location.pathname.endsWith('/practice')");
  await evaluate('history.back()');
  await openedWord();
  check(await evaluate("location.search === '?level=B1&type=PhrasalVerb'"), 'and it survives leaving the page');

  // ---- One word ----
  await click('Add to My Words');
  await waitFor("document.querySelector('.vs-panel').innerText.includes('Learning')", 'the word to be added');
  await type('#vs-note', 'From a podcast');
  await click('Save note');
  await waitFor("!document.querySelector('.vs-panel').innerText.includes('Save note')");
  check(sql('select personal_note from user_vocabularies') === 'From a podcast', 'a note is saved');
  await press('d');
  await press('s');
  for (let i = 0; i < 60 && sql('select count(*) from vocabulary_collection_words') !== '2'; i += 1) await sleep(100);
  check(sql('select count(*) from vocabulary_collection_words') === '2', 'keys mark a word as difficult and saved');

  // ---- Collections ----
  await click('Close (Esc)');
  await waitFor("!document.querySelector('.vs-panel')");
  await click('Select');
  for (let i = 0; i < 6; i += 1) { await evaluate(`document.querySelectorAll('.vs-item[data-id] input')[${i}].click()`); await sleep(20); }
  await layout('selecting');
  await shot('select');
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
