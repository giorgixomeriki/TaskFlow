/*
 * End-to-end check of Grammar Studio with a connection: finding, studying, planning.
 *
 *   DEMO_NAME=grammar DEMO_PORTS=30 ./demo-english.sh          (in one terminal)
 *   DEMO_NAME=grammar DEMO_PORTS=30 npm run e2e:grammar        (in client/)
 */
import { GRAMMAR, onServer, playSession, summary } from './grammar-play.mjs';
import { TOPICS, browser, check, count, layout, page, part, run, says, sql, text } from './studio.mjs';

const { evaluate, waitFor, click, type, open, resize, shot, press } = browser;
const PLANNER = '/english/vocabulary/planner';
const today = sql("select (now() at time zone 'Asia/Tbilisi')::date");
const follow = async (label) => { const link = `[...document.querySelectorAll('.vs a')].filter((a) => !a.closest('[inert]')).find((a) => a.innerText.trim().startsWith(${JSON.stringify(label)}))`; await waitFor(`!!${link}`, `link “${label}”`); await evaluate(`${link}.click()`); };
const choose = (label, value) => evaluate(`(() => { const s = document.querySelector('select[aria-label="${label}"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)}); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
const rows = () => evaluate("document.querySelectorAll('.gs-topic').length");
const inSession = () => waitFor("location.pathname.startsWith('/english/learn/') && !!document.querySelector('.en-section')", 'the session');
const search = 'input[aria-label^="Search topics"]';

await run(async () => {
  await part('Search, filters and coming back', async () => {
    await resize('desktop');
    await open(`${GRAMMAR}/topics`);
    await waitFor(`document.querySelectorAll('.gs-topic').length === ${TOPICS}`);
    await press('/');
    check(await evaluate(`document.activeElement === document.querySelector('${search}')`), 'the slash key goes to the search');
    await type(search, 'არტიკლ');
    await waitFor("document.querySelectorAll('.gs-topic').length < 5");
    check((await text('.gs-topic')).includes('Articles'), 'Georgian finds the articles');
    await type(search, 'if i were');
    await waitFor("document.querySelectorAll('.gs-topic').length < 5 && document.querySelector('.gs-topic a').pathname.endsWith('conditionals-second-third')", 'an example phrase finds the conditional');
    await click('Clear search');
    await choose('Any level', 'B1');
    await waitFor(`document.querySelectorAll('.gs-topic').length < ${TOPICS}`);
    const found = await rows();
    await evaluate("document.querySelector('.vs-page').scrollTop = 120");
    await evaluate("[...document.querySelectorAll('.gs-topic > a')].at(-1).click()");
    await waitFor("!!document.querySelector('.gs-over .gs-forms')");
    await press('Escape');
    await waitFor("!document.querySelector('.gs-over')");
    check(await rows() === found && await evaluate("document.querySelector('.vs-page').scrollTop") === 120 && await evaluate("location.search") === '?level=B1', 'closing a topic keeps the filter and the place in the list');
    await click('Clear');
    await waitFor(`document.querySelectorAll('.gs-topic').length === ${TOPICS}`);
  });

  await part('An opinion is not mastery', async () => {
    
    const label = await evaluate("document.querySelector('.gs-group[open] .gs-topic select').getAttribute('aria-label')");
    await choose(label, 'Known');
    await waitFor(`!!document.querySelector('.vs-toast')`, 'a confirmation');
    for (let i = 0; i < 40 && count("grammar_topic_assessments") === 0; i += 1) await new Promise((r) => { setTimeout(r, 50); });
    check(count('grammar_topic_assessments') > 0, 'the own status is saved');
    check((await text('.gs-group[open] .gs-topic')).includes('Not practised'), 'and the answers still say “not practised”');
    await open(`${GRAMMAR}/progress`);
    await says('You marked it as known. A short check would show it.');
  });

  await part('A chosen level', async () => {
    await open(GRAMMAR);
    await says('What is your level?');
    await click('B1');
    await says('It fits your level');
    await shot('level');
    await follow('See the path');
    await waitFor("document.querySelector('.gs-group[open] h2')?.innerText === 'B1 Intermediate'", 'the path opens at B1');
    check(await evaluate("document.querySelectorAll('.gs-group[open]').length") === 1, 'the path opens at the chosen level, beginner topics stay closed');
    sql("update user_profiles set current_estimated_level = 'Unassessed'"); // the other tests start without one
  });

  await part('One click for the day', async () => {
    await resize('phone');
    await open(GRAMMAR);
    await says('Next is');
    await click('10 min');
    await click('Start today’s grammar');
    await inSession();
    check(sql('select mode from practice_sessions') === 'GrammarDaily', 'the daily grammar session starts');
    await playSession('daily', { how: (s, n) => (n % 5 === 2 ? 'wrong' : 'right'), upTo: 4 });
    await click('← Save');
    await waitFor(`location.pathname === '${GRAMMAR}'`, 'the studio again');
    await says('Continue your session');
    await layout('overview with a session');
    await shot('continue');
    await follow('Continue your session');
    await inSession();
    const types = await playSession('daily', { how: (s, n) => (n % 6 === 2 ? 'wrong' : 'right') });
    check((await summary('daily')).length > 0 && types.length > 5, `it goes on where it stopped, ${types.length} more steps`);
    await click('Done');
    await waitFor(`location.pathname === '${GRAMMAR}'`);
    const plain = sql("select count(distinct section) from practice_session_items");
    check(Number(plain) >= 2, `it had ${sql("select string_agg(distinct section, ', ') from practice_session_items")}`);
    await says('Worth repeating now').catch(() => {});
    await shot('overview-after');
  });

  await part('Mistakes, comparisons and the exam', async () => {
    await open(`${GRAMMAR}/practice`);
    await says('to fix');
    await layout('mistakes');
    await shot('mistakes');
    await click('Practise only these');
    await inSession();
    check(sql("select mode from practice_sessions where ended_at is null") === 'Weakness', 'only the difficult ones are repeated');
    await click('← Save');
    await waitFor(`location.pathname === '${GRAMMAR}/practice'`, 'back where it was started');
    await open(`${GRAMMAR}/compare/since-for`);
    await click('Practise');
    await says('Continue').catch(() => {});
    await shot('replace');
    const replace = await evaluate("[...document.querySelectorAll('.gs-over button')].map((b) => b.innerText).join('|')");
    const yes = replace.split('|').find((t) => /new|end|start/i.test(t));
    await click(yes);
    await inSession();
    check(sql("select mode from practice_sessions where ended_at is null") === 'Compare', 'an unfinished session is replaced only after asking');
    await playSession('compare', { how: (s, n) => (n === 1 ? 'unsure' : 'right') });
    await summary('compare');
    await click('Done');
    await waitFor(`location.pathname === '${GRAMMAR}/compare/since-for'`);
  });

  await part('The shared planner', async () => {
    for (const size of ['desktop', 'phone']) {
      await resize(size);
      await open(PLANNER);
      await waitFor("!!document.querySelector('.gs-planner .vs-plan-row')", 'today’s practised grammar');
      await layout('planner with grammar');
      await evaluate("document.querySelector('.gs-planner').scrollIntoView()");
      await shot('planner');
    }
    await click('Choose a topic for me');
    await waitFor("!!document.querySelector('.gs-planned')", 'a chosen topic');
    check(count(`grammar_plan_entries where date = '${today}'`) === 1, 'a topic is chosen for today');
    await layout('planned topic');
    await shot('planned');
    await choose('Add a grammar topic', 'passive-voice');
    await waitFor("document.querySelectorAll('.gs-planned').length === 2", 'an added topic');
    await evaluate("document.querySelector('[aria-label^=\"Move \"][aria-label*=\"assive\"]').click()");
    await waitFor("!!document.querySelector('dialog[open]')");
    await shot('move');
    await evaluate("document.querySelector('dialog button[type=submit]').click()");
    await waitFor("document.querySelectorAll('.gs-planned').length === 1", 'the moved topic is gone');
    check(count(`grammar_plan_entries where date > '${today}'`) === 1, 'it is on tomorrow’s plan');
    const planned = await text('.gs-planned b');
    await evaluate("document.querySelector('.gs-planned .vs-btn').click()");
    await inSession();
    const step = onServer();
    check(!!step && sql("select mode from practice_sessions where ended_at is null") === 'GrammarDaily', `one click starts ${planned}`);
    await playSession('planned');
    await summary('planned');
    await click('Done');
    await waitFor(`location.pathname === '${PLANNER}' && !!document.querySelector('.gs-planned .vs-done.is-on')`, 'the topic is done');
    check(true, 'and the day shows it as studied');
    await click('Daily grammar exam');
    await inSession();
    await playSession('exam', { how: (s, n) => (n === 0 ? 'wrong' : 'right') });
    await summary('exam');
    await click('Done');
    await waitFor("document.querySelector('.gs-planner')?.innerText.includes('Grammar exam:')", 'the exam result');
    check(true, 'the exam result is on the day');
    for (const size of ['desktop', 'phone']) {
      await resize(size);
      for (const view of ['week', 'month', 'year']) {
        await open(`${PLANNER}?view=${view}`);
        await waitFor(view === 'week' ? "document.querySelector('.vs-week')?.innerText.includes('grammar:')" : view === 'month' ? "!!document.querySelector('.vs-gram')" : "!!document.querySelector('.vs-year [aria-label*=\"grammar\"]')", `grammar in the ${view}`);
        await layout(view);
        await shot(`planner-${view}`);
      }
    }
    check(true, 'week, month and year show grammar');
  });

  await part('Old addresses', async () => {
    await resize('desktop');
    await open(`${GRAMMAR}/reported-speech`);
    await waitFor("location.pathname.startsWith('/english/grammar/topics/') && !!document.querySelector('.gs-over .gs-forms')", 'the topic of the old lesson');
    await follow('Earlier lesson');
    await waitFor("location.pathname.startsWith('/english/grammar/lessons/')");
    await waitFor("document.body.innerText.includes('Reported')", 'the earlier lesson');
    await shot('earlier-lesson');
    check((await page()) === '', 'old lessons can still be read');
  });
});
