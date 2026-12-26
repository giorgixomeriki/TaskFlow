/*
 * End-to-end check of downloads and studying without a connection, at phone
 * size, with the production build: only that has the service worker. The web
 * server really is stopped for the offline part. Same demo as the other
 * vocabulary tests, with this build in front of it on a port of its own.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addDays } from '../src/components/vocab/plan.js';
import { sleep } from './browser.mjs';

const PORT = '5194';
const root = new URL('..', import.meta.url).pathname.replaceAll('%20', ' ').replaceAll("%27", "'");
const folder = mkdtempSync(join(tmpdir(), 'taskflow-offline-'));
const dist = join(folder, 'dist');
const files = join(folder, 'files');
const vite = join(root, 'node_modules/vite/bin/vite.js');
execFileSync(process.execPath, [vite, 'build', '--outDir', dist, '--logLevel', 'error'], { cwd: root });

let server = null;
const isUp = () => fetch(`http://localhost:${PORT}/`).then(() => true, () => false);
async function startServer() {
  server = spawn(process.execPath, [vite, 'preview', '--outDir', dist, '--port', PORT, '--strictPort'], { cwd: root, stdio: 'ignore', env: { ...process.env, ENGLISH_API_URL: 'http://localhost:5190', TASKFLOW_API_URL: 'http://localhost:5111' } });
  for (let i = 0; i < 100 && !(await isUp()); i += 1) await sleep(100);
}
async function stopServer() { const gone = new Promise((r) => { server.once('exit', r); }); server.kill(); await gone; }
process.on('exit', () => { server?.kill(); rmSync(folder, { recursive: true, force: true }); });

await startServer();
process.env.PORT = PORT;
const { HOME, browser, check, count, kept, layout, page, part, play, run, says, sql, text } = await import('./studio.mjs');
const { evaluate, waitFor, click, open, resize, shot, send } = browser;

const today = sql("select (now() at time zone 'Asia/Tbilisi')::date");
const until = async (test, what) => { for (let i = 0; i < 100; i += 1) { if (await test()) { check(true, what); return; } await sleep(100); } check(false, what); };
const attempts = () => count('vocabulary_review_attempts');
const sync = () => text('.vs-sync');
const ready = () => waitFor("!!document.querySelector('.vs-plan')", 'the day');
const connection = async (on) => {
  if (on) await startServer(); else await stopServer();
  await send('Network.emulateNetworkConditions', { offline: !on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
};
const stored = () => evaluate(`(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('taskflow-offline'); q.onsuccess = () => r(q.result); });
  const all = (s) => new Promise((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); });
  const [days, records] = [await all('days'), await all('records')];
  const cached = (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)))).flat();
  const tokens = Object.keys(localStorage).filter((k) => k.endsWith('_token')).map((k) => localStorage.getItem(k));
  return JSON.stringify({ dates: days.map((d) => d.date), records, cached, leaked: tokens.some((t) => t && JSON.stringify([days, records, localStorage.getItem('offline-account')]).includes(t)) });
})()`).then(JSON.parse);

await run(async () => {
  await send('Network.enable');
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: files });
  await resize('phone');

  await part('Downloading a day and several days', async () => {
    await open(`${HOME}/planner`);
    await click('Choose 10 words for me');
    await ready();
    await waitFor("document.querySelectorAll('.vs-plan-list .vs-plan-row').length === 10");
    await click('Download for offline');
    await waitFor("[...document.querySelectorAll('a')].some((a) => a.innerText.trim() === 'Downloaded')", 'the downloaded state');
    await layout('downloaded day');
    await shot('planner');
    const { cached, leaked, dates } = await stored();
    check(dates.join() === today && cached.includes('/index.html'), `the day and ${cached.length} files of the app are on the device`);
    check(!leaked && cached.every((f) => !f.startsWith('/api')), 'no login and no server answers are in the offline storage');

    for (const n of [1, 2]) { await open(`${HOME}/planner/${addDays(today, n)}`); await click('Choose 10 words for me'); await until(() => count(`vocabulary_plan_entries where date = '${addDays(today, n)}'`) >= 10, `words for ${addDays(today, n)}`); }
    await open('/offline');
    await waitFor("document.querySelectorAll('.vs-page input[type=checkbox]').length === 2", 'two more days');
    await layout('downloads');
    await shot('downloads');
    await click('Select all');
    await click('Download 2 days');
    await until(async () => (await stored()).dates.length === 3, 'two selected days are downloaded together');
    await waitFor("document.querySelectorAll('.vs-page input[type=checkbox]').length === 0");
    check((await sync()).includes('Online') && (await sync()).includes('Everything is synchronized'), 'it says that everything is synchronized');
    await evaluate("document.querySelectorAll('[aria-label^=Remove]')[2].click()");
    await until(async () => (await stored()).dates.length === 2, 'a day can be removed from the device');
    check(count(`vocabulary_plan_entries where date = '${addDays(today, 2)}' and removed_at is null`) >= 10, 'and stays in the plan');
  });

  await part('PDF and CSV', async () => {
    await open(`${HOME}/planner`);
    await ready();
    await click('Save as PDF');
    const saved = (ending) => { try { return readdirSync(files).find((f) => f.endsWith(ending)); } catch { return undefined; } };
    await until(() => saved('.pdf'), 'a PDF is saved');
    await click('Save as CSV');
    await until(() => saved('.csv'), 'a CSV is saved');
    const words = sql(`select w.display_word || '|' || w.georgian_translation from vocabulary_plan_entries e join vocabulary_words w on w.id = e.vocabulary_word_id where e.date = '${today}' and removed_at is null`).split('\n').map((l) => l.split('|'));
    const flat = (t) => t.replace(/\s+/g, '');
    const pdf = flat(execFileSync('pdftotext', [join(files, saved('.pdf')), '-'], { encoding: 'utf8' }));
    const csv = readFileSync(join(files, saved('.csv')));
    const short = (georgian) => georgian.split(' — ')[0].replace(/\s*\([^()]*[A-Za-z]{2,}[^()]*\)/g, '').trim();
    check(words.length === 10 && words.every(([w, g]) => pdf.includes(flat(w)) && pdf.includes(flat(short(g)))), 'the PDF has every word with its Georgian, as text');
    check(csv.subarray(0, 3).toString('hex') === 'efbbbf' && words.every(([w, g]) => csv.toString('utf8').includes(w) && csv.toString('utf8').includes(short(g).replaceAll('"', '""'))), 'and so has the CSV, in UTF-8');
    if (process.env.SHOTS) execFileSync('cp', [join(files, saved('.pdf')), join(files, saved('.csv')), process.env.SHOTS]);
  });

  const before = { attempts: attempts(), mine: count('user_vocabularies') };
  await part('Studying with the server gone', async () => {
    await connection(false);
    check(!(await isUp()), 'the web server is stopped');
    await open(`${HOME}/planner`);
    await waitFor("location.pathname === '/offline'", 'the downloads instead of the planner');
    await says('On this device');
    check((await sync()).startsWith('Offline') && (await page()).includes('You need a connection to download days'), 'the app opens and says it is offline');
    await layout('downloads offline');
    await shot('offline');
    await open(`/offline/${today}`);
    await click('Start learning');
    await waitFor("!!document.querySelector('.vs-play')", 'the session');
    const kind = `plan:${today}`;
    await play({ kind, upTo: 14, shots: 'play' });
    const place = await text('.vs-play .vs-row .vs-muted');
    await send('Page.reload');
    await click('Continue: Active recall');
    await waitFor("!!document.querySelector('.vs-play')");
    check(await text('.vs-play .vs-row .vs-muted') === place, `closing the app keeps the place (${place})`);
    await play({ kind, wrong: (n) => n === 3 });
    await click('Start the exam');
    await play({ kind });
    await says('Day finished. Exam: 12 of 12 right');
    await says('Your answers are kept on this device');
    await layout('offline result');
    await click('Back to the day');
    await says('10 studied');
    await shot('offline-day');
    check((await page()).includes('Exam 12/12'), 'the exam shows on the downloaded day');
    for (const [name, key] of [['Flashcards', `${kind}:cards`], ['Recall', `${kind}:recall`], ['English to Georgian', 'offline'], ['Matching'], ['Choose by context', 'offline']]) {
      await click(name);
      await waitFor("!!document.querySelector('.vs-play')", name);
      await play(key ? { kind: key, upTo: 2 } : {});
      if (name !== 'Matching') await click('Stop practising'); else await click('Back to the day');
      await waitFor("!!document.querySelector('.vs-choices')");
    }
    check(true, 'flashcards, recall, translation, matching and context work');
    await click('Listen');
    await says('1 of 10');
    await click('Back to the day');
    check(true, 'the day can be heard with the device’s own voice');
    const { records } = await stored();
    check(records.length > 20 && (await sync()).includes(`${records.length} answers waiting`), `${records.length} answers wait on the device`);
    check(attempts() === before.attempts && count('user_vocabularies') === before.mine, 'nothing has reached the server');
  });

  await part('Back online', async () => {
    const { records } = await stored();
    await connection(true);
    await until(async () => (await sync()).includes('Everything is synchronized'), 'the answers are sent by themselves');
    await shot('synchronized');
    check((await stored()).records.length === 0, 'and leave the device');
    check(count('user_vocabularies') === before.mine + 10, 'the new words are in My Words');
    const history = attempts() - before.attempts;
    check(sql(`select date || ' ' || correct || '/' || questions from vocabulary_exams`) === `${today} 12/12`, 'the exam result arrived once');
    check(history === 10, `each word's first answer became one review (${history})`);
    check(count(`vocabulary_plan_entries where date = '${today}' and studied_at is not null`) === 10, 'the day is studied in the planner');
    // The same answers again, as after a connection that broke off before the confirmation.
    const again = await evaluate(`fetch('/api/v1/vocabulary/planner/sync', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('english_coach_token') }, body: JSON.stringify({ sentAt: new Date().toISOString(), records: ${JSON.stringify(records.map(({ owner, ...r }) => r))} }) }).then((r) => r.status)`);
    check(again === 200 && attempts() - before.attempts === history, 'sending them again adds nothing');
    await open(`${HOME}/planner`);
    await ready();
    check((await text('.vs-figures')).replace(/\s+/g, ' ').startsWith('10 Planned 10 Studied'), 'the planner shows the day as studied');
  });

  await part('An ended login and another account', async () => {
    await open(`/offline/${today}`);
    await connection(false);
    await evaluate("localStorage.removeItem('taskflow_token')");
    await send('Page.reload');
    await click('Recall');
    await waitFor("!!document.querySelector('.vs-play .vs-bar')");
    await play({ kind: `plan:${today}:recall`, upTo: 1 });
    await click('Stop practising');
    await connection(true);
    await until(async () => (await sync()).includes('Sign in to send it'), 'without a login the answer waits, and the page says so');
    await layout('signed out');
    await shot('sign-in');
    await open('/login');
    await waitFor("!!document.querySelector('input[type=password]')");
    await browser.type('input[type=email]', 'demo@example.com');
    await browser.type('input[type=password]', 'Demo-Learner-1');
    await evaluate("document.querySelector('input[type=password]').form.requestSubmit()");
    await until(async () => (await stored()).records.length === 0, 'after signing in it is sent, on whatever page that is');
    await click('Logout');
    await waitFor("location.pathname === '/login'");
    await open('/offline');
    await says('Sign in to see your downloads');
    check((await stored()).dates.length === 2 && !(await page()).includes('studied'), 'after signing out the downloads are hidden');
  });
});
