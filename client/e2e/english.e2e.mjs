/*
 * End-to-end check of English Coach in a real browser, at phone and desktop size.
 * No dependencies: drives the installed Chrome over its DevTools protocol.
 *
 *   DEMO_NAME=e2e ./demo-english.sh --reset     (in one terminal)
 *   npm run e2e                                 (in client/)
 * then restart the demo with --a-week-later and run: npm run e2e -- later
 *
 * It answers from the local e2e database's own answer keys, and refuses to run
 * against anything but localhost. SHOTS=<folder> also saves screenshots.
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = 'http://localhost:5183';
const DB = 'english_coach_e2e';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS = process.env.SHOTS;
const SIZES = { phone: [375, 740, true], desktop: [1280, 850, false] };

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const sql = (query) => execFileSync('psql', ['-h', 'localhost', '-d', DB, '-Atc', query], { encoding: 'utf8' }).trim();
const problems = [];
const check = (ok, what) => { console.log(`${ok ? '  ok  ' : ' FAIL '} ${what}`); if (!ok) problems.push(what); };

// ---- Browser ----

const profile = mkdtempSync(join(tmpdir(), 'english-e2e-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const browserUrl = await new Promise((resolve, reject) => {
  let text = '';
  chrome.stderr.on('data', (d) => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) resolve(m[0]); });
  chrome.on('exit', () => reject(new Error('Chrome did not start')));
});
const target = (await (await fetch(`http://${new URL(browserUrl).host}/json/list`)).json()).find((t) => t.type === 'page');
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => { socket.onopen = r; });
let nextId = 0;
const waiting = new Map();
const consoleErrors = [];
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const { resolve, reject } = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  } else if (message.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
  } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push(message.params.args.map((a) => a.value ?? a.description).join(' '));
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  nextId += 1;
  waiting.set(nextId, { resolve, reject });
  socket.send(JSON.stringify({ id: nextId, method, params }));
});
const evaluate = async (expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
};
const waitFor = async (expression, what = expression) => {
  for (let i = 0; i < 200; i += 1) {
    const value = await evaluate(expression);
    if (value) return value;
    await sleep(50);
  }
  throw new Error(`Timed out waiting for: ${what}\nOn screen: ${(await evaluate('document.body.innerText')).slice(0, 600)}`);
};
const button = (text) => `[...document.querySelectorAll('button')].find((b) => !b.disabled && (b.innerText.trim().startsWith(${JSON.stringify(text)}) || b.getAttribute('aria-label') === ${JSON.stringify(text)}))`;
const click = async (text) => { await waitFor(`!!${button(text)}`, `button “${text}”`); await evaluate(`${button(text)}.click()`); };
const type = (selector, value) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
})()`);
const press = async (key) => {
  const event = { key, code: key, windowsVirtualKeyCode: key === 'Enter' ? 13 : key.charCodeAt(0), text: key === 'Enter' ? '\r' : key };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
};
const open = async (path) => { await send('Page.navigate', { url: BASE + path }); await waitFor('document.readyState === "complete"'); };

let size = '';
const resize = async (name) => {
  size = name;
  const [width, height, mobile] = SIZES[name];
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
};
const shot = async (name) => {
  if (!SHOTS) return;
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(join(SHOTS, `${size}-${name}.png`), Buffer.from(data, 'base64'));
};
/** Nothing may stick out sideways, and everything tappable has to be big enough for a thumb. */
const layout = async (where) => {
  const found = await evaluate(`(() => {
    const wide = document.documentElement.scrollWidth > window.innerWidth + 1;
    const small = [...document.querySelectorAll('.en-page button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.innerText);
    return JSON.stringify({ wide, small });
  })()`);
  const { wide, small } = JSON.parse(found);
  if (wide || small.length) check(false, `${size}: layout of ${where} (${wide ? 'scrolls sideways' : `small buttons: ${small.join(', ')}`})`);
};

// ---- Playing a session ----

const current = () => {
  const id = sql("select i.id from practice_session_items i join practice_sessions s on s.id = i.session_id where s.ended_at is null and i.answered_at is null order by i.sort_order limit 1");
  if (!id) return null;
  const [type_, purpose, content] = sql(`select type || '§' || purpose || '§' || content_json from practice_session_items where id = '${id}'`).split('§');
  return { id, type: type_, purpose, content: JSON.parse(content) };
};
const get = (content, name) => content[name] ?? content[name[0].toUpperCase() + name.slice(1)];

/** Answers the step on screen. `how`: right, wrong, unsure or keyboard. */
async function answer(step, how) {
  const { type: kind, content } = step;
  const right = how !== 'wrong';
  const text = get(content, 'answer');
  if (kind === 'Lesson') return click('Got it');
  if (kind === 'WordCard') return click('Learn this word');
  if (kind === 'Module') return click('Skip this activity');
  if (kind === 'Write') { await type('.en-input', 'I have written something here.'); return click('Compare with an example'); }
  if (kind === 'Story') {
    for (let n = 0; n < 12 && !(await evaluate(`!!${button('Now from memory')}`)); n += 1) {
      await evaluate("document.querySelector('.en-options .en-option').click()");
      await sleep(60);
      if (n === 1) { await layout('a story'); await shot('story-middle'); }
    }
    await shot('story-end');
    return click('Now from memory');
  }
  if (kind === 'Sort') {
    for (const [phrase, group] of get(content, 'pairs')) {
      await waitFor(`document.querySelector('.en-sort-card')?.innerText === ${JSON.stringify(phrase)}`);
      await evaluate(`[...document.querySelectorAll('.en-sort button')].find((b) => b.innerText === ${JSON.stringify(group)}).click()`);
    }
    return null;
  }
  if (kind === 'Match') {
    for (const [word, meaning] of get(content, 'pairs')) {
      await evaluate(`(() => { const [l, r] = document.querySelectorAll('.en-match > div'); [...l.children].find((b) => b.innerText === ${JSON.stringify(word)}).click(); })()`);
      await sleep(20);
      await evaluate(`(() => { const r = document.querySelectorAll('.en-match > div')[1]; [...r.children].find((b) => !b.disabled && b.innerText === ${JSON.stringify(meaning)}).click(); })()`);
      await sleep(20);
    }
    return null;
  }
  if (kind === 'Choice') {
    const option = get(content, 'options').map((o) => get(o, 'text')).findIndex((o) => (o === text) === right);
    if (how === 'keyboard') { await press(String(option + 1)); await sleep(50); return press('Enter'); }
    await evaluate(`document.querySelectorAll('.en-option')[${option}].click()`);
  } else if (kind === 'Spot') {
    await evaluate(`(() => { const all = [...document.querySelectorAll('.en-spot button')]; all.find((b) => (b.innerText.replace(/^[^\\w']+|[^\\w']+$/g, '') === ${JSON.stringify(text)}) === ${right}).click(); })()`);
  } else if (kind === 'Order') {
    const words = right ? text.replace(/[.?!]$/, '').split(' ') : [null];
    for (const word of words) {
      await evaluate(`(() => { const all = [...document.querySelectorAll('.en-tiles .en-tile:not(:disabled)')]; (all.find((b) => b.innerText.toLowerCase() === ${JSON.stringify(word?.replace(/[,.]/g, '').toLowerCase() ?? '')}) ?? all.find((b) => b.innerText.replace(/[,.?!]/g, '').toLowerCase() === ${JSON.stringify(word?.replace(/[,.]/g, '').toLowerCase() ?? '')}) ?? all[0]).click(); })()`);
      await sleep(15);
    }
  } else if (kind === 'Cloze') {
    for (const [i, gap] of text.split(' / ').entries()) {
      await evaluate(`(() => { const el = document.querySelectorAll('.en-gap')[${i}]; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(right ? gap : 'zzz')}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await sleep(20);
    }
  } else {
    const selector = kind === 'Fill' ? '.en-gap' : '.en-input';
    await type(selector, right ? text : `${kind === 'Fill' ? 'zzz' : `${text} wrong`}`);
    if (how === 'keyboard') { await evaluate(`document.querySelector('${selector}').focus()`); return press('Enter'); }
  }
  await sleep(30);
  return click(how === 'unsure' ? 'Check: not sure' : 'Check: I’m sure');
}

/** Plays until the summary. `choose(step, n)` decides how each step is answered. */
async function play(name, choose) {
  const seen = {};
  for (let n = 0; n < 150; n += 1) {
    const step = current();
    if (!step) break;
    await waitFor("!!document.querySelector('.en-section') && !document.querySelector('.en-feedback')", 'the next step');
    const first = !seen[step.type];
    seen[step.type] = (seen[step.type] ?? 0) + 1;
    await layout(`${name}: ${step.type}`);
    if (first) await shot(`${name}-${step.type}`);
    const how = choose(step, n);
    await answer(step, how);
    if (['Lesson', 'WordCard', 'Module', 'Story'].includes(step.type)) {
      for (let i = 0; i < 100 && current()?.id === step.id; i += 1) await sleep(30);
      await sleep(80);
      continue;
    }
    await waitFor("!!document.querySelector('.en-feedback')", `feedback on ${step.type}: ${get(step.content, 'answer')}`);
    const graded = !['Write', 'Match', 'Sort'].includes(step.type);
    if (graded) {
      const good = await evaluate("document.querySelector('.en-feedback').classList.contains('is-good')");
      if (good !== (how !== 'wrong')) check(false, `${step.type} answered ${how} was marked ${good ? 'right' : 'wrong'}: ${get(step.content, 'answer')}`);
    }
    await layout(`${name}: feedback on ${step.type}`);
    if (first) await shot(`${name}-${step.type}-feedback`);
    await click('Continue');
    await sleep(60);
  }
  await waitFor("document.querySelector('.en-title')?.innerText.match(/complete|saved/)", 'the summary');
  await layout(`${name}: summary`);
  await shot(`${name}-summary`);
  return seen;
}
const home = async () => { await open('/english'); await waitFor("!!document.querySelector('.en-plan')", 'the home page'); };

// ---- The run ----

try {
  await Promise.all([send('Page.enable'), send('Runtime.enable')]);
  await resize('phone');
  await open('/login');
  await waitFor("!!document.querySelector('input[type=password]')");
  await type('input[type=email]', 'demo@example.com');
  await type('input[type=password]', 'Demo-Learner-1');
  await evaluate("document.querySelector('input[type=password]').form.requestSubmit()");
  await waitFor("location.pathname !== '/login'", 'login');

  if (process.argv[2] === 'later') {
    console.log('A week later');
    await home();
    check((await evaluate('document.body.innerText')).includes('Did it last?'), 'topics from last week come back as a check');
    await shot('later-home');
    await click('Start Learning');
    await waitFor("location.pathname.startsWith('/english/learn/')");
    await play('later', () => 'right');
    check((await evaluate('document.body.innerText')).includes('It lasted:'), 'a check that holds is rewarded');
    throw null; // done: straight to the clean-up
  }

  console.log('Home');
  await home();
  const text = () => evaluate("document.body.innerText");
  check((await text()).includes('Start Learning · 60 min'), 'an hour is the default');
  check(await evaluate(`!!${button('90 min')}`), '90 minutes is one click away');
  check((await text()).includes('Finding your level'), 'the first mission starts by finding the level');
  check(!(await text()).includes('Recommended for you'), 'no recommendations without evidence');
  await layout('home');
  await shot('home-new');
  const profileBefore = sql("select to_jsonb(p) - 'daily_goal_minutes' - 'updated_at' from user_profiles p");
  await evaluate("[...document.querySelectorAll('.en-chip')].find((b) => b.innerText === '30 min').click()");
  await click('Make 30 min my daily length');
  await waitFor("!document.querySelector('.en-goal')");
  await shot('goal');
  await home();
  check((await text()).includes('Start Learning · 30 min'), 'another daily length can be chosen and is remembered');
  check(sql("select to_jsonb(p) - 'daily_goal_minutes' - 'updated_at' from user_profiles p") === profileBefore, 'nothing else in the profile changes');
  await evaluate("[...document.querySelectorAll('.en-chip')].find((b) => b.innerText === '60 min').click()");
  await click('Make 60 min my daily length');
  await waitFor("!document.querySelector('.en-goal')");
  await home();

  console.log('First mission, 60 minutes, on a phone');
  await click('Start Learning');
  await waitFor("location.pathname.startsWith('/english/learn/')");
  const kinds = await play('mission', (step, n) => (step.purpose === 'Diagnostic' ? (n % 4 === 3 ? 'wrong' : 'right') : ['right', 'right', 'wrong', 'unsure', 'keyboard'][n % 5]));
  console.log(`   ${JSON.stringify(kinds)}`);
  check(kinds.Choice / Object.values(kinds).reduce((a, b) => a + b) < 0.3, 'less than a third is multiple choice');
  check(Object.keys(kinds).length >= 9, `${Object.keys(kinds).length} different kinds of step`);
  check((await text()).includes('What you know, and what you guessed'), 'the summary separates knowledge from guesses');
  check(sql("select count(*) from learner_mistakes m join practice_session_items i on i.exercise_key = m.exercise_key where i.purpose = 'Diagnostic'") === '0', 'diagnostic answers never become mistakes');

  console.log('Topic practice on a desktop');
  await resize('desktop');
  await home();
  await layout('home');
  await shot('home');
  check((await text()).includes('Your level so far'), 'the level range appears on the home page');
  await click('Practise I wish and If only');
  await waitFor("location.pathname.startsWith('/english/learn/')");
  await click('Got it');
  await sleep(200);
  let sawPace = false;
  let hinted = false;
  let disputed = false;
  await play('topic', () => 'right').then(() => {}); // all right: the session has to get harder
  sawPace = Number(sql("select count(*) from practice_session_items i join practice_sessions s on s.id = i.session_id where s.mode = 'Topic' and i.type = 'Transform'")) > 0;
  check(sawPace, 'topic practice includes transformations');

  await home();
  await click('Practise Reporting what people said');
  await waitFor("location.pathname.startsWith('/english/learn/')");
  await click('Got it');
  await sleep(200);
  for (let n = 0; n < 40 && !(hinted && disputed); n += 1) {
    const step = current();
    if (!step) break;
    await waitFor("!document.querySelector('.en-feedback')");
    if (!hinted && await evaluate(`!!${button('Give me a hint')}`)) {
      await click('Give me a hint');
      await waitFor("!!document.querySelector('.en-hint')", 'the hint');
      await shot('hint');
      hinted = true;
    }
    const open_ = ['Translate', 'Transform', 'Correct'].includes(step.type);
    await answer(step, open_ && !disputed ? 'wrong' : 'right');
    await waitFor("!!document.querySelector('.en-feedback')");
    if (open_ && !disputed) {
      check(await evaluate("!!document.querySelector('.en-diff.is-extra')"), 'a wrong sentence shows which words differ');
      await shot('diff');
      await click('My answer is right too');
      await waitFor("document.querySelector('.en-feedback').innerText.includes('Taken out of your results')", 'the dispute');
      await shot('disputed');
      disputed = true;
    }
    await click('Continue');
    await sleep(80);
  }
  check(hinted, 'a hint can be asked for');
  check(disputed, 'an answer can be disputed');
  check(sql("select count(*) from practice_session_items where hint_used") !== '0', 'the hint is remembered');
  await click('Show timer');
  await sleep(1100);
  check(/^\d+:\d\d$/.test(await evaluate("document.querySelector('.en-timer').innerText")), 'the optional timer counts up');
  await shot('timer');

  console.log('Leaving, coming back and switching');
  await home();
  check((await text()).includes('Pick up where you left off'), 'the unfinished session is offered first');
  await click('Daily challenge');
  await waitFor("!!document.querySelector('.en-confirm')", 'the question before ending a session');
  await shot('replace');
  await click('End it and start new');
  await waitFor("location.pathname.startsWith('/english/learn/')");
  await play('challenge', () => 'right');
  await home();
  check((await text()).includes('Daily challenge ✓'), 'the daily challenge is marked as done');

  console.log('Phrases, stories, word game and boss, on a phone');
  await resize('phone');
  await click('Practise Turn it off, not turn off it');
  await waitFor("location.pathname.startsWith('/english/learn/')");
  const phraseKinds = await play('phrases', () => 'right');
  check(phraseKinds.Sort > 0 && phraseKinds.Cloze > 0, 'phrase practice has sorting and gap texts');
  await open('/english/stories');
  await waitFor(`!!${button('Play')}`, 'the stories');
  await layout('stories');
  await shot('stories');
  await click('Play');
  await waitFor("location.pathname.startsWith('/english/learn/')");
  await waitFor("!!document.querySelector('.en-options')");
  await evaluate("document.querySelector('.en-options .en-option').click()");
  await sleep(100);
  await send('Page.reload');
  await waitFor("!!document.querySelector('.en-story-note')", 'the story to continue where it was');
  check(true, 'a story keeps its place after a reload');
  const storyKinds = await play('story', () => 'right');
  check(storyKinds.Story === 1 && Object.keys(storyKinds).length >= 4, 'a story is followed by active recall');
  await open('/english/stories');
  await waitFor(`!!${button('Play again')}`, 'the ending in the collection');
  check(/[12] of 3 endings found/.test(await text()), 'the ending is collected');
  await home();
  await click('Word game');
  await waitFor("location.pathname.startsWith('/english/learn/')");
  await play('words', (step, n) => (n % 6 === 5 ? 'wrong' : 'right'));
  await home();
  check((await text()).includes('This week: 1 of 5 days'), 'the week is counted in days');
  await click('Weekly boss');
  await waitFor("location.pathname.startsWith('/english/learn/')");
  await waitFor("!!document.querySelector('.en-boss')", 'the boss bar');
  await play('boss', () => 'right');
  check((await text()).includes('You beat this week’s boss'), 'the boss can be beaten');
  await home();
  check((await text()).includes('Weekly boss ★'), 'the win shows on the home page');
  await resize('desktop');
  await open('/english/stories');
  await waitFor(`!!${button('Play again')}`);
  await layout('stories');
  await shot('stories');
  await home();

  console.log('Ninety minutes in one click');
  await click('90 min');
  await waitFor("location.pathname.startsWith('/english/learn/')");
  check(sql('select planned_minutes from practice_sessions where ended_at is null') === '90', 'one click starts 90 minutes');
  await waitFor(`!!${button('Finish now')}`);
  await click('Finish now');
  await waitFor("document.querySelector('.en-title')?.innerText.match(/complete|saved/)");

  for (const name of ['desktop', 'phone']) {
    await resize(name);
    console.log(`Other pages, ${name}`);
    await home();
    await layout('home with history');
    await shot('home-history');
    await open('/english/mistakes');
    await waitFor("document.body.innerText.includes('Practise my weak spots')");
    check((await text()).includes('you were sure'), 'confident mistakes are marked');
    await layout('mistakes');
    await shot('mistakes');
    await open('/english/progress');
    await waitFor("document.body.innerText.includes('Right on your own')", 'insights');
    await layout('progress');
    await shot('progress');
    await open('/english/grammar/reported-speech');
    await waitFor(`!!${button('Practise this topic')}`, 'practice for an older lesson');
    await layout('grammar lesson');
    await evaluate(`${button('Practise this topic')}.scrollIntoView({ block: 'end' })`);
    await shot('lesson');
  }
  check(consoleErrors.length === 0, `no errors in the browser console${consoleErrors.length ? `: ${[...new Set(consoleErrors)].slice(0, 3).join(' | ')}` : ''}`);
} catch (error) {
  if (error) {
    check(false, error.message);
    await shot('failure').catch(() => {});
  }
} finally {
  const gone = new Promise((r) => { chrome.once('exit', r); });
  send('Browser.close').catch(() => {});
  await gone;
  for (let i = 0; i < 20; i += 1) { // Chrome's helper processes may still be writing for a moment
    try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(200); }
  }
}
console.log(problems.length ? `\n${problems.length} problem(s)` : '\nEverything passed');
process.exit(problems.length ? 1 : 0);
