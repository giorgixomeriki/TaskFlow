/*
 * End-to-end check of downloading a grammar topic and studying it at phone size
 * with the production build and the web server stopped.
 *
 *   DEMO_NAME=grammar DEMO_PORTS=30 ./demo-english.sh              (in one terminal)
 *   DEMO_NAME=grammar DEMO_PORTS=30 npm run e2e:grammar-offline    (in client/)
 */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from './browser.mjs';
import { buildAndServe } from './preview.mjs';

const { PORT, isUp, startServer, stopServer, files } = await buildAndServe();
await startServer();
process.env.PORT = PORT;
const { GRAMMAR, playSession, summary } = await import('./grammar-play.mjs');
const { TOPICS, browser, check, count, layout, page, part, run, says, sql, text } = await import('./studio.mjs');
const { evaluate, waitFor, click, open, resize, shot, send } = browser;

const TOPIC = 'past-simple-vs-present-perfect';
const COMPARISON = 'past-simple-present-perfect';
const HERE = `/offline/grammar/${TOPIC}`;
const until = async (test, what) => { for (let i = 0; i < 100; i += 1) { if (await test()) { check(true, what); return; } await sleep(100); } check(false, what); };
const connection = async (on) => {
  if (on) await startServer(); else await stopServer();
  await send('Network.emulateNetworkConditions', { offline: !on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
};
const stored = async () => JSON.parse(await evaluate(`(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('taskflow-grammar'); q.onsuccess = () => r(q.result); });
  const all = (s) => new Promise((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); });
  const result = JSON.stringify({ topics: await all('days'), records: await all('records') });
  db.close();
  return result;
})()`));
const follow = async (label) => { const link = `[...document.querySelectorAll('.vs a')].find((a) => a.innerText.trim().startsWith(${JSON.stringify(label)}))`; await waitFor(`!!${link}`, `link “${label}”`); await evaluate(`${link}.click()`); };
const player = () => waitFor("!!document.querySelector('.en-section')", 'the practice');
const answers = () => Number(sql('select count(*) from practice_session_items where answered_at is not null'));
const sync = () => text('.vs-sync');
let solutions;
/** The step on screen, from what the device keeps. */
const onDevice = (key) => async () => {
  const kept = JSON.parse(await evaluate("localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('grammar-running:')) ?? '')") ?? '{}');
  const run_ = kept[key];
  const item = run_ ? run_.items.find((i) => !i.feedback) : solutions.fresh;
  if (!item) return null;
  return { id: item.id, type: item.type, content: { ...item, answer: solutions[item.key]?.answer, options: item.options?.map((o) => ({ text: o })) } };
};
/** Before the first answer nothing is kept yet; the practice always begins with the explanation. */
const begin = (first) => { solutions.fresh = first; };

await run(async () => {
  await send('Network.enable');
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: files });
  await resize('phone');

  await part('Downloading', async () => {
    await open(`${GRAMMAR}/topics/${TOPIC}`);
    await click('Download for offline');
    await waitFor("[...document.querySelectorAll('a')].some((a) => a.innerText.trim() === 'Downloaded')", 'the downloaded state');
    const { topics } = await stored();
    check(topics.length === 1 && topics[0].exercises.length > 20 && topics[0].comparisons.some((c) => c.slug === COMPARISON), `the topic is on the device with ${topics[0].exercises.length} exercises`);
    solutions = Object.fromEntries(topics[0].exercises.map((e) => [e.key, e.solution]));
    await click('Save as PDF');
    await until(() => { try { return readdirSync(files).some((f) => f === `grammar-${TOPIC}.pdf`); } catch { return false; } }, 'the topic is saved as a PDF');
    const pdf = execFileSync('pdftotext', [join(files, `grammar-${TOPIC}.pdf`), '-'], { encoding: 'utf8' });
    check(/[ა-ჰ]{4}/.test(pdf) && !/\{[savotck]:/.test(pdf), 'with its Georgian as text');
    if (process.env.SHOTS) execFileSync('cp', [join(files, `grammar-${TOPIC}.pdf`), process.env.SHOTS]);
    await open('/offline');
    await waitFor(`document.querySelectorAll('select[aria-label="A grammar topic"] option').length === ${TOPICS}`, 'the other topics');
    await layout('downloads');
    await shot('off-downloads');
  });

  const before = answers();
  await part('Studying with the server gone', async () => {
    await connection(false);
    check(!(await isUp()), 'the web server is stopped');
    await open(GRAMMAR);
    await waitFor("location.pathname === '/offline'", 'the downloads instead of the studio');
    await follow('Present Perfect vs Past Simple');
    await waitFor(`location.pathname === '${HERE}' && !!document.querySelector('.gs-visual')`, 'the topic');
    await layout('offline topic');
    await shot('off-topic');
    await follow('Practise');
    await player();
    begin({ id: 'first', type: 'Lesson' });
    await playSession('off', { current: onDevice(TOPIC), how: (s, n) => (n === 2 ? 'wrong' : n === 4 ? 'unsure' : 'right'), upTo: 7 });
    await send('Page.reload');
    await player();
    const step = await onDevice(TOPIC)();
    check(!!step && (await text('.en-page') || await page()).length > 0, 'closing the app keeps the place');
    begin(null);
    const types = await playSession('off', { current: onDevice(TOPIC) });
    check(types.includes('Write') || types.includes('Translate'), `it goes on to whole sentences: ${types.join(', ')}`);
    const result = await summary('off');
    check(!/undefined|NaN/.test(result), 'the summary is complete');
    await click('Done');
    await waitFor(`location.pathname === '${HERE}'`, 'the topic again');
    await open(`${HERE}?compare=${COMPARISON}`);
    await waitFor("!!document.querySelector('.gs-sides')");
    await layout('offline comparison');
    await follow('Practise the difference');
    await player();
    const first = JSON.parse(await evaluate(`JSON.stringify(document.querySelector('.en-page, .gs-play').innerText)`));
    check(first.length > 0, 'the comparison can be practised');
    await click('← Save');
    await open('/offline/sheets/tenses');
    await waitFor("document.querySelectorAll('.gs-table').length > 2", 'a cheat sheet');
    await layout('offline sheet');
    await click('Save as PDF');
    await until(() => readdirSync(files).includes('grammar-tenses.pdf'), 'a cheat sheet can be saved without a connection');
    const { records } = await stored();
    check(records.length >= 12 && (await sync()).includes(`${records.length} answers waiting`), `${records.length} answers wait on the device`);
    check(answers() === before, 'nothing has reached the server');
  });

  await part('Back online', async () => {
    const { records } = await stored();
    await connection(true);
    await until(async () => (await stored()).records.length === 0, 'the answers are sent by themselves');
    await until(async () => (await sync()).includes('Everything is synchronized'), 'and the page says so');
    check(answers() - before === records.length, `each of the ${records.length} answers arrived once`);
    check(count("practice_sessions where ended_at is not null and mode in ('Topic', 'Compare')") === new Set(records.map((r) => r.runId)).size, 'as one finished practice');
    check(count('learner_mistakes') > 0, 'the mistake is in the notebook');
    const again = await evaluate(`fetch('/api/v1/grammar/studio/sync', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('english_coach_token') }, body: JSON.stringify({ sentAt: new Date().toISOString(), records: ${JSON.stringify(records.map(({ owner, ...r }) => r))} }) }).then((r) => r.status)`);
    check(again === 200 && answers() - before === records.length, `sending them again adds nothing (${again})`);
    await open(`${GRAMMAR}/topics/${TOPIC}`);
    await says('answers were right on the first try');
    check(true, 'the studio counts them');
    await open('/english/vocabulary/planner');
    await waitFor("document.querySelector('.gs-planner')?.innerText.includes('Practised')", 'the practice on today’s plan');
    check(true, 'and so does the calendar');
  });

  await part('Another account', async () => {
    await click('Logout');
    await waitFor("location.pathname === '/login'");
    await open(HERE);
    await says('This topic isn’t on this device');
    check((await stored()).topics.length === 1, 'after signing out the topic is hidden, but not lost');
  });
});
