/*
 * End-to-end check of downloading listening lessons and doing them at phone size
 * with the production build and the web server stopped.
 *
 *   DEMO_NAME=grammar DEMO_PORTS=30 ./demo-english.sh                (in one terminal)
 *   DEMO_NAME=grammar DEMO_PORTS=30 npm run e2e:listening-offline    (in client/)
 *
 * It loads one public-domain recording from VOA Learning English, so it needs the internet.
 */
import { readFileSync } from 'node:fs';
import { sleep } from './browser.mjs';
import { buildAndServe } from './preview.mjs';

const { PORT, isUp, startServer, stopServer } = await buildAndServe();
await startServer();
process.env.PORT = PORT;
const { browser, check, layout, part, run, says, sql, text } = await import('./studio.mjs');
const { evaluate, waitFor, click, type, open, resize, shot, send } = browser;

const RECORDED = 'watching-grass-grow';
const SPOKEN = 'standup-qa';
const lesson = (slug) => JSON.parse(readFileSync(new URL(`../../personal-english-coach/backend/src/PersonalEnglishCoach.Application/Listening/Content/Lessons/${slug}.json`, import.meta.url), 'utf8'));
const until = async (test, what) => { for (let i = 0; i < 100; i += 1) { if (await test()) { check(true, what); return; } await sleep(100); } check(false, what); };
const connection = async (on) => {
  if (on) await startServer(); else await stopServer();
  await send('Network.emulateNetworkConditions', { offline: !on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
};
const stored = async () => JSON.parse(await evaluate(`(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('taskflow-listening'); q.onsuccess = () => r(q.result); });
  const all = (s) => new Promise((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); });
  const result = JSON.stringify({ lessons: (await all('days')).map((d) => ({ slug: d.date, audio: d.audio?.byteLength ?? 0 })), records: await all('records') });
  db.close();
  return result;
})()`));
const step = (name) => evaluate(`[...document.querySelectorAll('.ls-steps button')].find((b) => b.innerText.replace(/^\\d+\\s*/, '').trim() === ${JSON.stringify(name)}).click()`);
const events = () => Number(sql('select count(*) from listening_events'));
const sync = () => text('.vs-sync');

sql('delete from listening_events; delete from listening_items; delete from listening_collections; delete from listening_settings; delete from user_listening_attempts');

await run(async () => {
  await send('Network.enable');
  await resize('phone');

  await part('Downloading', async () => {
    await open(`/english/listening/${RECORDED}`);
    await click('Download');
    await waitFor("[...document.querySelectorAll('a')].some((a) => a.innerText.trim() === 'Downloaded')", 'the downloaded state');
    await open('/offline');
    await waitFor("document.querySelectorAll('select[aria-label=\"A listening lesson\"] option').length > 30", 'the other lessons');
    await evaluate(`(() => { const s = document.querySelector('select[aria-label="A listening lesson"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${SPOKEN}'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await click('Download lesson');
    await until(async () => (await stored()).lessons.length === 2, 'two lessons are on the device');
    const { lessons } = await stored();
    check(lessons.find((l) => l.slug === RECORDED).audio > 500000, `with the recording (${lessons.map((l) => `${l.slug} ${Math.round(l.audio / 1024)} KB`).join(', ')})`);
    await layout('downloads');
    await evaluate("document.querySelector('select[aria-label=\"A listening lesson\"]').scrollIntoView({ block: 'center' })");
    await shot('off-listening-downloads');
  });

  await part('A lesson with the server gone', async () => {
    const l = lesson(RECORDED);
    await connection(false);
    check(!(await isUp()), 'the web server is stopped');
    await open('/english/listening');
    await waitFor("location.pathname === '/offline'", 'the downloads instead of the studio');
    await open(`/offline/listening/${RECORDED}`);
    await says(l.words[0].meaning);
    await layout('offline lesson');
    await shot('off-listening-words');
    await step('Dictation');
    await waitFor("!!document.querySelector('.ls-step textarea')");
    await send('Runtime.evaluate', { expression: "[...document.querySelectorAll('.ls-step button')].find((b) => b.innerText.includes('Play the sentence')).click()", userGesture: true });
    await waitFor("[...document.querySelectorAll('.ls-step button')].some((b) => b.innerText.trim() === 'Stop')", 'the sentence is playing');
    await waitFor("[...document.querySelectorAll('.ls-step button')].some((b) => b.innerText.includes('Play the sentence'))", 'and stops at its end');
    check(true, 'the kept recording plays one sentence and stops');
    await step('Questions');
    await waitFor("!!document.querySelector('.ls-question')");
    await evaluate(`(() => { const right = ${JSON.stringify(l.questions.map((q) => q.answer))}; document.querySelectorAll('.ls-question').forEach((f, i) => [...f.querySelectorAll('label')].find((o) => o.innerText.trim() === right[i]).querySelector('input').click()); })()`);
    await click('Check my answers');
    await says(`${l.questions.length} of ${l.questions.length} right`);
    await step('Finish');
    await type('.ls-note textarea', 'Written on a train');
    await waitFor("document.querySelector('.ls-note').innerText.includes('Saved')", 'the note saves itself');
    await click('Favourite');
    await until(async () => (await stored()).records.length >= 3, 'answers, note and favourite wait on the device');
    check((await sync()).includes('waiting'), 'the page says so');
    await send('Page.reload');
    await waitFor("document.querySelector('.ls-note textarea')?.value === 'Written on a train'", 'the note after opening the app again');
    check(await evaluate("[...document.querySelectorAll('.ls-marks button')].some((b) => b.innerText.includes('Favourite') && b.getAttribute('aria-pressed') === 'true')"), 'marks and notes stay without a connection');
    check(events() === 0, 'nothing has reached the server');
  });

  await part('Back online', async () => {
    const { records } = await stored();
    await connection(true);
    await until(async () => (await stored()).records.length === 0, 'everything is sent by itself');
    await until(async () => (await sync()).includes('Everything is synchronized'), 'and the page says so');
    check(sql(`select is_favorite || ' ' || note || ' ' || (completed_at is not null) from listening_items where item_key = 'l:${RECORDED}'`) === 'true Written on a train true', 'the marks are in the account');
    check(Number(sql("select count(*) from listening_events where activity = 'Questions' and correct = total")) === 1, 'the answers are graded by the server');
    const before = events();
    const again = await evaluate(`fetch('/api/v1/listening/studio/sync', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('english_coach_token') }, body: JSON.stringify({ sentAt: new Date().toISOString(), records: ${JSON.stringify(records.map(({ owner, ...r }) => r))} }) }).then((r) => r.status)`);
    check(again === 200 && events() === before, `sending them again adds nothing (${again})`);
    await open('/english/listening/library?view=done');
    await waitFor("document.querySelectorAll('.ls-card').length === 1", 'the lesson among the completed ones');
    check(true, 'the studio shows the lesson as completed');
  });

  await part('Another account', async () => {
    await click('Logout');
    await waitFor("location.pathname === '/login'");
    await open(`/offline/listening/${RECORDED}`);
    await says('This lesson isn’t on this device');
    check((await stored()).lessons.length === 2, 'after signing out the lessons are hidden, but not lost');
  });
});
