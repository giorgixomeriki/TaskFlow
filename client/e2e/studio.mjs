/*
 * What the Vocabulary Studio's browser tests share: signing in to the demo,
 * answering the questions of a session, and checking the layout.
 *
 * Start the demo first: DEMO_NAME=vocab DEMO_PORTS=10 ./demo-english.sh
 * For another demo, give the test the same DEMO_NAME and DEMO_PORTS. It empties that learner's vocabulary, practice and grammar plan,
 * and needs the whole word library, not only the demo's few packs.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { openBrowser } from './browser.mjs';

const OFFSET = Number(process.env.DEMO_PORTS ?? 10);
const BASE = `http://localhost:${process.env.PORT ?? 5183 + OFFSET}`;
const DB = `english_coach_${process.env.DEMO_NAME ?? 'vocab'}`;
const CONTENT = new URL('../../personal-english-coach/backend/src/PersonalEnglishCoach.Application/Practice/Content/', import.meta.url);
export const TOPICS = readdirSync(new URL('Topics/', CONTENT)).length;
export const COMPARISONS = readdirSync(new URL('Comparisons/', CONTENT)).reduce((n, file) => n + JSON.parse(readFileSync(new URL(`Comparisons/${file}`, CONTENT), 'utf8')).length, 0);
export const SIZES = { desktop: [1440, 900, false], laptop: [1100, 760, false], phone: [375, 740, true] };
export const HOME = '/english/vocabulary';
export const sql = (query) => execFileSync('psql', ['-h', 'localhost', '-d', DB, '-Atc', query], { encoding: 'utf8' }).trim();
const problems = [];
export const check = (ok, what) => { console.log(`${ok ? '  ok  ' : ' FAIL '} ${what}`); if (!ok) problems.push(what); };

sql('delete from vocabulary_exams; delete from vocabulary_plan_entries; delete from vocabulary_plan_settings; delete from vocabulary_assessments; delete from vocabulary_review_attempts; delete from vocabulary_collections; delete from user_vocabularies; delete from vocabulary_words where owner_user_id is not null');
sql('delete from learner_mistakes; delete from practice_session_items; delete from practice_sessions; delete from grammar_plan_entries; delete from grammar_topic_assessments'); // grammar is in the same planner

export const browser = await openBrowser({ base: BASE, sizes: SIZES, shots: process.env.SHOTS });
const { send, evaluate, waitFor, click, type, open, resize, shot, consoleErrors, currentSize, close } = browser;
export const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
export const page = () => text('.vs');
export const says = (words) => waitFor(`document.querySelector('.vs')?.innerText.includes(${JSON.stringify(words)})`, `“${words}”`);
export const count = (query) => Number(sql(`select count(*) from ${query}`));
export const layout = async (where) => {
  const found = JSON.parse(await evaluate(`(() => {
    const studio = document.querySelector('.vs');
    const visible = [...studio.querySelectorAll('button, input:not([type=checkbox]), a')].filter((b) => !b.closest('[inert]') && b.offsetParent && b.checkVisibility() && b.getBoundingClientRect().width);
    const small = ${currentSize() === 'phone'} ? visible.filter((b) => b.getBoundingClientRect().height < 39 && !b.closest('p, table, h3, .gs-lines, .vs-tabs') && !b.matches('.vs-under, .vs-year-days button, .ls-calendar button, [type=radio]')).map((b) => b.innerText || b.getAttribute('aria-label')) : [];
    const scroller = studio.querySelector('.gs-over .vs-page') ?? studio.querySelector('.vs-page, .vs-play');
    return JSON.stringify({ wide: document.documentElement.scrollWidth > innerWidth + 1 || (scroller && scroller.scrollWidth > scroller.clientWidth + 1), tall: studio.getBoundingClientRect().bottom > innerHeight + 1, small, nameless: visible.filter((b) => b.tagName === 'BUTTON' && !b.innerText.trim() && !b.getAttribute('aria-label')).length });
  })()`));
  if (found.wide || found.tall || found.small.length || found.nameless) check(false, `${currentSize()}: layout of ${where}: ${JSON.stringify(found)}`);
};

/** The session as the device keeps it, which says what the right answers are. */
export const kept = async (kind) => JSON.parse(await evaluate("localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('vocab-running:')) ?? '')") ?? '{}')?.[kind];
export const step = () => evaluate("[...document.querySelectorAll('.vs-steps .is-on, .vs-play .vs-row .vs-muted, .vs-question')].map((e) => e.innerText).join(' ')");

/** @param {{upTo?: number, wrong?: (n: number) => boolean, kind?: string, shots?: string}} options answers from the kept session when `kind` is given, otherwise guesses */
export async function play({ upTo = 400, wrong = () => false, kind, shots } = {}) {
  const seen = new Set();
  for (let n = 0; n < upTo; n += 1) {
    if (!(await evaluate("!!document.querySelector('.vs-play .vs-bar')"))) return seen; // finished, or before an exam
    const before = await step();
    const session = kind && await kept(kind);
    const q = session ? session.questions[session.progress.queue[session.progress.at]] : null;
    const view = await evaluate("(() => { const q = document.querySelector('.vs-play'); return q.querySelector('.vs-flash') ? 'card' : q.querySelector('.vs-match') ? 'match' : q.querySelector('.vs-tray') ? 'tiles' : q.querySelector('textarea') ? 'write' : q.querySelector('.vs-answers') ? 'choose' : q.querySelector('form') ? 'type' : 'intro'; })()");
    const name = `${await text('.vs-stage-name') || await text('.vs-steps .is-on')} ${view}`.trim();
    if (!seen.has(name)) { seen.add(name); await layout(name); if (shots) await shot(`${shots}-${name.replaceAll(' ', '-')}`); }
    if (view === 'card') { await click('Show the answer'); if (shots && n === 0) await shot(`${shots}-turned`); await layout('turned card'); await click(wrong(n) ? 'Forgot' : session?.step === 'cards' ? 'Knew it' : 'Good'); } else if (view === 'intro') await click('Next');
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
      if (session?.step !== 'exam') await waitFor("!!document.querySelector('.vs-verdict')", 'a verdict');
      if (session?.step !== 'exam' && !isWrong && !(await text('.vs-verdict')).startsWith('Right')) check(false, `the right answer was refused: ${JSON.stringify(q).slice(0, 300)}`);
      if (session?.step !== 'exam') await click('Continue');
    }
    await waitFor(`!document.querySelector('.vs-play .vs-bar') || [...document.querySelectorAll('.vs-steps .is-on, .vs-play .vs-row .vs-muted, .vs-question')].map((e) => e.innerText).join(' ') !== ${JSON.stringify(before)}`, `the step after ${before}`);
  }
  return seen;
}

/** One failure doesn't hide the others. ONLY=<text> runs just the parts with that in their name. */
export async function part(name, run) {
  if (process.env.ONLY && !name.toLowerCase().includes(process.env.ONLY.toLowerCase())) return;
  try { await run(); } catch (error) { check(false, `${name}: ${error.stack.slice(0, 700)}`); await shot(`failure-${name.slice(0, 12).replaceAll(' ', '-')}`); }
}

/** Signs in and runs the parts, then says how it went. */
export async function run(parts) {
  try {
    await Promise.all([send('Page.enable'), send('Runtime.enable')]);
    await resize('desktop');
    await open('/login');
    await waitFor("!!document.querySelector('input[type=password]')");
    await type('input[type=email]', 'demo@example.com');
    await type('input[type=password]', 'Demo-Learner-1');
    await evaluate("document.querySelector('input[type=password]').form.requestSubmit()");
    await waitFor("location.pathname !== '/login'", 'login');
    await parts();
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
}
