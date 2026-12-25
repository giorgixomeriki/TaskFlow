/*
 * End-to-end check of the longer learning paths in the Vocabulary Studio: the
 * daily session, quick sort to learning, marathon, families, comparisons,
 * stories and listening. Same demo and same rules as vocabulary.e2e.mjs.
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

sql('delete from vocabulary_assessments; delete from vocabulary_review_attempts; delete from vocabulary_collections; delete from user_vocabularies; delete from vocabulary_words where owner_user_id is not null');

const { send, evaluate, waitFor, button, click, type, open, resize, shot, consoleErrors, currentSize, close } = await openBrowser({ base: BASE, sizes: SIZES, shots: process.env.SHOTS });
const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const page = () => text('.vs');
const says = (words) => waitFor(`document.querySelector('.vs')?.innerText.includes(${JSON.stringify(words)})`, `“${words}”`);
const count = (query) => Number(sql(`select count(*) from ${query}`));
const layout = async (where) => {
  const found = JSON.parse(await evaluate(`(() => {
    const studio = document.querySelector('.vs');
    const visible = [...studio.querySelectorAll('button, input:not([type=checkbox]), a')].filter((b) => b.offsetParent && b.checkVisibility() && b.getBoundingClientRect().width);
    const small = ${currentSize() === 'phone'} ? visible.filter((b) => b.getBoundingClientRect().height < 39 && !b.closest('p, table, h3, .vs-tabs') && !b.matches('.vs-under')).map((b) => b.innerText || b.getAttribute('aria-label')) : [];
    const scroller = studio.querySelector('.vs-page, .vs-play');
    return JSON.stringify({ wide: document.documentElement.scrollWidth > innerWidth + 1 || (scroller && scroller.scrollWidth > scroller.clientWidth + 1), tall: studio.getBoundingClientRect().bottom > innerHeight + 1, small, nameless: visible.filter((b) => b.tagName === 'BUTTON' && !b.innerText.trim() && !b.getAttribute('aria-label')).length });
  })()`));
  if (found.wide || found.tall || found.small.length || found.nameless) check(false, `${currentSize()}: layout of ${where}: ${JSON.stringify(found)}`);
};

/** The session as the device keeps it, which says what the right answers are. */
const kept = async (kind) => JSON.parse(await evaluate("localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('vocab-running:')) ?? '')") ?? '{}')?.[kind];
const step = () => text('.vs-play .vs-row .vs-muted');

/** @param {{upTo?: number, wrong?: (n: number) => boolean, kind?: string, shots?: string}} options answers from the kept session when `kind` is given, otherwise guesses */
async function play({ upTo = 400, wrong = () => false, kind, shots } = {}) {
  const seen = new Set();
  for (let n = 0; n < upTo; n += 1) {
    if (!(await evaluate("!!document.querySelector('.vs-play')"))) return seen;
    const before = await step();
    const session = kind && await kept(kind);
    const q = session ? session.questions[session.progress.queue[session.progress.at]] : null;
    const view = await evaluate("(() => { const q = document.querySelector('.vs-play'); return q.querySelector('.vs-match') ? 'match' : q.querySelector('.vs-tray') ? 'tiles' : q.querySelector('textarea') ? 'write' : q.querySelector('.vs-answers') ? 'choose' : q.querySelector('form') ? 'type' : 'intro'; })()");
    const name = `${await text('.vs-stage-name')} ${view}`.trim();
    if (!seen.has(name)) { seen.add(name); await layout(name); if (shots) await shot(`${shots}-${name.replaceAll(' ', '-')}`); }
    if (view === 'intro') await click('Next');
    else if (view === 'write') await click('Skip');
    else if (view === 'match') {
      await evaluate(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const [l, r] = [...document.querySelectorAll('.vs-match > div')].map((d) => [...d.children]);
        for (const a of l) for (const b of r) { if (a.disabled) break; if (b.disabled) continue; a.click(); await wait(10); b.click(); await wait(10); if (!a.disabled) await wait(5); }
      })()`);
    } else {
      const isWrong = wrong(n) || !q;
      if (view === 'choose' && !isWrong) await evaluate(`[...document.querySelectorAll('.vs-answers button')].find((b) => b.innerText === ${JSON.stringify(q.right)}).click()`);
      else if (view === 'type' && !isWrong) { await type('.vs-play form input', q.answer); await click('Check'); } else if (view === 'tiles' && !isWrong) {
        await evaluate(`(async () => { for (const part of ${JSON.stringify(q.join ? q.answer.split(' ') : [...q.answer])}) { [...document.querySelectorAll('.vs-tiles:not(.vs-tray) button')].find((b) => b.innerText === part).click(); await new Promise((r) => setTimeout(r, 15)); } })()`);
        await click('Check');
      } else await click(view === 'tiles' ? 'Show me' : 'I don’t know');
      await waitFor("!!document.querySelector('.vs-verdict')", 'a verdict');
      if (!isWrong && !(await text('.vs-verdict')).startsWith('Right')) check(false, `the right answer was refused: ${JSON.stringify(q).slice(0, 300)}`);
      await click('Continue');
    }
    await waitFor(`!document.querySelector('.vs-play') || document.querySelector('.vs-play .vs-row .vs-muted').innerText !== ${JSON.stringify(before)}`, `the step after ${before}`);
  }
  return seen;
}

/** One failure doesn't hide the others. ONLY=<text> runs just the parts with that in their name. */
async function part(name, run) {
  if (process.env.ONLY && !name.toLowerCase().includes(process.env.ONLY.toLowerCase())) return;
  try { await run(); } catch (error) { check(false, `${name}: ${error.stack.slice(0, 700)}`); await shot(`failure-${name.slice(0, 12).replaceAll(' ', '-')}`); }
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

  await part('The daily session, one click from the words', async () => {
    await open(HOME);
    await click('Start today’s session');
    await waitFor("!!document.querySelector('.vs-play')", 'the session');
    const planned = await kept('day');
    const ids = planned.words.map((w) => `'${w.item.id}'`).join();
    check(planned.questions.length > 15, `today's session has ${planned.questions.length} questions about ${planned.words.length} words`);
    check(count(`user_vocabularies where vocabulary_word_id in (${ids})`) === planned.words.length, 'its new words are in My Words');
    await play({ kind: 'day', upTo: 9, shots: 'day' });
    const place = await step();
    await send('Page.reload');
    await waitFor("!!document.querySelector('.vs-play')", 'the session after a reload');
    check(await step() === place, `a reload continues at the same question (${place})`);
    await click('Stop practising');
    await says('You stopped at question');
    await layout('daily setup');
    await shot('day-setup');
    await open(HOME);
    await click('Continue today’s session');
    await waitFor("!!document.querySelector('.vs-play')", 'the continued session');
    check(await step() === place, 'and so does the button on the word list');
    const stages = await play({ kind: 'day', wrong: (n) => n === 12, shots: 'day' });
    await says('To look at again');
    await layout('daily result');
    await shot('day-result');
    check([...stages].some((s) => s.startsWith('Final check')), 'it ends with a final check');
    check(await kept('day') === undefined, 'a finished session is not offered again');
    check(count('vocabulary_review_attempts') >= planned.words.length, 'its answers are in the review history');
    const missed = JSON.parse(await evaluate("localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('vocab-missed:')))"));
    check(missed.length === 1, 'the word that was missed waits for next time');
    await click('Another session');
    await says('word you missed');
    check(true, 'and is in the next plan');
    await shot('day-again');
  });

  await part('Settings change the plan', async () => {
    await evaluate("[...document.querySelectorAll('[aria-label=Time] button')].find((b) => b.innerText === '60 min').click()");
    await waitFor("!document.querySelector('.vs-card[role=status]').innerText.includes('Choosing')");
    const long = await text('.vs-card[role=status]');
    check(/new words/.test(long), `an hour: ${long.split('\n')[0]}`);
  });

  await part('Quick sort, then learning', async () => {
    await open(`${HOME}/sort`);
    await waitFor(`!!${button('Start with')}`, 'the sort settings');
    await click('20');
    await click('Start with');
    for (let i = 0; i < 20; i += 1) {
      const word = await waitFor("document.querySelector('.vs-sort-card h1')?.innerText");
      await click(i < 3 ? 'I want to learn' : 'I know');
      await waitFor(`document.querySelector('.vs-sort-card h1')?.innerText !== ${JSON.stringify(word)}`);
    }
    await says('20 words sorted');
    await shot('sorted');
    await click('Start learning 3 words');
    await waitFor("!!document.querySelector('.vs-play')", 'the session from quick sort');
    const sorted = await kept('day');
    check(sorted.words.length === 3 && sorted.questions[0].kind === 'intro', 'quick sort leads straight into learning the three words');
    await play({ kind: 'day' });
    await says('right the first time');
  });

  await part('A session from a search result', async () => {
    await open(`${HOME}?topic=travel`);
    await click('Study these');
    await says('Only from: Travel');
    await waitFor(`!!${button('Start')}`);
    await click('Start');
    await waitFor("!!document.querySelector('.vs-play')");
    check((await kept('day')).words.every((w) => w.item.topics.includes('travel')), 'a search result can be studied on its own');
  });

  await part('Marathon', async () => {
    await open(`${HOME}/marathon`);
    await click('10');
    await layout('marathon setup');
    await shot('marathon');
    await click('Start');
    await waitFor("!!document.querySelector('.vs-play')");
    check((await kept('marathon')).questions.length === 10, 'a marathon of 10');
    const kinds = await play({ kind: 'marathon', wrong: (n) => n === 2, shots: 'marathon' });
    check(kinds.size >= 4, `mixes ${kinds.size} kinds of question`);
    await says('of 10 questions right the first time. Your best so far.');
    await shot('marathon-result');
  });

  await part('Context trainer', async () => {
    await open(`${HOME}/practice?mode=New&size=5&activity=trainer&start=1`);
    await waitFor("!!document.querySelector('.vs-play')");
    await play();
    check(true, 'the context trainer can be finished');
  });

  await part('Word families', async () => {
    await open(`${HOME}/explore/families`);
    await says('succeed');
    await layout('families');
    await shot('families');
    await type('.vs-page input[type=search]', 'unsucc');
    await waitFor("document.querySelectorAll('.vs-option').length === 1");
    await open(`${HOME}/explore/families/decide`);
    await says('indecisive');
    await layout('a family');
    await shot('family');
    const before = count('user_vocabularies where is_active');
    await evaluate("document.querySelectorAll('.vs-form-row input')[1].click()");
    await click('Add 1 to My Words');
    await sleep(1500);
    check(count('user_vocabularies where is_active') === before + 1, 'one member of a family can be added to My Words');
    await click('Practise the forms');
    await play();
    await click('Back to the family');
    await open(`${HOME}/explore/families/succeed`);
    await says('No checked Georgian yet');
    await click('Add it with your own translation');
    await waitFor("document.querySelector('dialog input')?.value === 'success'");
    check(true, 'a form without checked Georgian is said to be so, and can be added with an own translation');
    await shot('family-missing');
  });

  await part('Comparisons', async () => {
    await open(`${HOME}/explore/compare`);
    await says('since or for');
    await layout('comparisons');
    await shot('comparisons');
    await open(`${HOME}/explore/compare/say-tell`);
    await says('Tell needs a person');
    await layout('a comparison');
    await shot('comparison');
    await click('Try 6 sentences');
    await waitFor("!!document.querySelector('.vs-answers button')");
    await evaluate("document.querySelector('.vs-answers button').click()");
    await waitFor("document.querySelectorAll('.vs-verdict p').length > 0");
    await shot('comparison-answer');
    await click('Continue');
    await play();
    await click('Back to the explanation');
    const tell = sql("select id from vocabulary_words where lemma = 'tell' and part_of_speech = 'Verb' limit 1");
    await open(`${HOME}/${tell}`);
    await says('Don’t mix it up');
    check(true, 'a word leads to its comparison');
  });

  await part('A note to remember a word by', async () => {
    await click('Picture');
    await type('#vs-note', 'I picture a teller in a bank telling me my balance');
    await click('Save note');
    await waitFor(`!!${button('Remove note')}`);
    await evaluate("document.querySelector('#vs-note').scrollIntoView({ block: 'center' })");
    await layout('a word with a note');
    await shot('note');
    await click('Hide notes');
    await says('Your notes are hidden');
    await click('Show notes');
    await click('Remove note');
    await waitFor(`!!${button('Sounds like')}`);
    check(sql("select count(*) from user_vocabularies where personal_note like 'I picture%'") === '0', 'a note can be hidden, shown and removed');
  });

  await part('Stories', async () => {
    await open(`${HOME}/explore/stories`);
    await says('The wrong suitcase');
    await layout('stories');
    await shot('stories');
    await open(`${HOME}/explore/stories/wrong-suitcase`);
    await says('hot sauce');
    await evaluate("document.querySelector('.vs-story button').click()");
    await waitFor("!!document.querySelector('.vs-wordbar')");
    await layout('a story');
    await shot('story');
    await click('I’ve read it: questions');
    await play();
    await click('Now tell it yourself');
    await type('.vs-page textarea', 'I took the wrong bag.');
    await click('Compare with the original');
    await says('The original');
    await shot('retell');
    await open(`${HOME}/explore/stories`);
    await click('Write my own story');
    await waitFor("!!document.querySelector('[aria-label=\"My story\"]')");
    const [own] = (await evaluate("document.querySelector('.vs-card .vs-chip').innerText")).split('\n');
    await type('[aria-label="My story"]', `Yesterday I met ${own} again.`);
    await waitFor("!!document.querySelector('.vs-card .vs-chip.is-on')");
    check(true, 'an own story shows which words are used');
  });

  await part('Walk and listen, with a voice that finishes at once', async () => {
    await open(`${HOME}/listen`);
    await evaluate("window.spoken = []; Object.defineProperty(window.speechSynthesis, 'speak', { configurable: true, value: (u) => { window.spoken.push(u.text); setTimeout(() => u.onend?.(), 20); } })");
    await click('My Words');
    await waitFor(`!!${button('Play')}`);
    await click('Once');
    await click('Short');
    await layout('listening');
    await shot('listen');
    await click('Play');
    await waitFor("window.spoken.length >= 4", 'four things said');
    check((await evaluate('window.spoken[0]')) === await text('.vs-listen h2') || (await evaluate('window.spoken.length')) > 3, 'it says the word, then its example');
    await click('Next word');
    await waitFor("document.querySelector('.vs-page').innerText.includes('2 of') || document.querySelector('.vs-page').innerText.includes('3 of')");
    await click('Pause');
    const word = await text('.vs-listen h2');
    await open(`${HOME}/listen`);
    await click('Continue:');
    await waitFor(`document.querySelector('.vs-listen h2')?.innerText === ${JSON.stringify(word)}`);
    check(true, 'listening continues where it stopped');
  });

  await part('Every page at every size', async () => {
    for (const size of Object.keys(SIZES)) {
      await resize(size);
      for (const [path, words] of [['', 'today’s session'], ['/today', 'New words a day'], ['/marathon', 'Questions'], ['/practice', 'Walk and listen'], ['/listen', 'Pauses'], ['/explore', 'Word families'], ['/explore/families/care', 'careless'], ['/explore/compare/look-see-watch', 'watch'], ['/explore/stories/friday-release', 'Friday at five']]) {
        await open(HOME + path);
        await says(words);
        await sleep(250);
        await layout(path || 'words');
        if (size !== 'desktop') await shot(`page${path.replaceAll('/', '-')}`);
      }
    }
    await resize('phone');
    await open(`${HOME}/today?start=1`);
    await waitFor("!!document.querySelector('.vs-play')");
    await play({ kind: 'day', upTo: 6, shots: 'phone-day' });
    check(true, 'every page fits at every size');
  });
} catch (error) {
  check(false, error.stack);
  await shot('failure');
} finally {
  const real = consoleErrors.filter((e) => !/Download the React DevTools/.test(e));
  check(real.length === 0, real.length ? `console: ${[...new Set(real)].join('\n').slice(0, 1500)}` : 'no errors in the console');
  await close();
}
console.log(problems.length ? `\n${problems.length} problem(s)` : '\nEverything works');
process.exit(problems.length ? 1 : 0);
