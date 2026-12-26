/* What the two browser tests of Grammar Studio share. */
import { sleep } from './browser.mjs';
import { createAnswer, get } from './session.mjs';
import { browser, check, layout, sql } from './studio.mjs';

export const GRAMMAR = '/english/grammar';
const { evaluate, waitFor, click, shot, currentSize } = browser;

/** Inside a session, the page around it is English Coach's or the offline one. */
const around = async (where) => {
  const { wide, small } = JSON.parse(await evaluate(`JSON.stringify({ wide: document.documentElement.scrollWidth > innerWidth + 1, small: [...document.querySelectorAll('.en-page button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.innerText) })`));
  if (wide || (currentSize() === 'phone' && small.length)) check(false, `${currentSize()}: layout of ${where}: ${wide ? 'scrolls sideways' : small.join(', ')}`);
};
const answer = createAnswer(browser, around);

/** The step on screen with its answer, from the demo's database. */
export const onServer = () => {
  const row = sql("select i.id || '§' || i.type || '§' || i.content_json from practice_session_items i join practice_sessions s on s.id = i.session_id where s.ended_at is null and i.answered_at is null order by i.sort_order limit 1");
  if (!row) return null;
  const [id, type, content] = row.split('§');
  return { id, type, content: JSON.parse(content) };
};

/** Plays to the summary, or for `upTo` steps. `how(step, n)`: right, wrong or unsure. */
export async function playSession(name, { how = () => 'right', current = onServer, upTo = 100 } = {}) {
  const types = [];
  for (let n = 0; n < upTo; n += 1) {
    const step = await current(); // eslint-disable-line no-await-in-loop
    if (!step) break;
    await waitFor("!!document.querySelector('.en-section') && !document.querySelector('.en-feedback')", 'the next step');
    if (!types.includes(step.type)) await shot(`${name}-${step.type}`);
    types.push(step.type);
    await around(`${name}: ${step.type}`);
    const way = how(step, n);
    await answer(step, way);
    if (step.type === 'Lesson') { for (let i = 0; i < 100 && (await current())?.id === step.id; i += 1) await sleep(30); await sleep(80); continue; }
    await waitFor("!!document.querySelector('.en-feedback')", `feedback on ${step.type}: ${get(step.content, 'answer')}`);
    if (!['Write', 'Match', 'Sort'].includes(step.type)) {
      const good = await evaluate("document.querySelector('.en-feedback').classList.contains('is-good')");
      if (good !== (way !== 'wrong')) check(false, `${step.type} answered ${way} was marked ${good ? 'right' : 'wrong'}: ${get(step.content, 'answer')}`);
    }
    if (way === 'wrong') await shot(`${name}-wrong`);
    await click('Continue');
    await sleep(60);
  }
  return types;
}
export const summary = async (name) => { await waitFor("document.querySelector('.en-title')?.innerText.match(/complete|saved/)", 'the summary'); await around(`${name}: summary`); await shot(`${name}-summary`); return evaluate("document.querySelector('.en-page')?.innerText ?? document.body.innerText"); };
