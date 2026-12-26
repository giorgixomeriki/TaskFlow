/*
 * End-to-end check of the daily word planner: planning from every list, the
 * day, week and month, studying a day, moving, undo and the past.
 * Same demo as the other vocabulary tests.
 */
import { addDays, dayName, longDay } from '../src/components/vocab/plan.js';
import { sleep } from './browser.mjs';
import { HOME, SIZES, browser, check, count, kept, layout, page, part, play, run, says, sql, text } from './studio.mjs';

const { evaluate, waitFor, click, open, press, resize, shot, send } = browser;
const PLANNER = `${HOME}/planner`;
const today = sql("select (now() at time zone 'Asia/Tbilisi')::date");
const tomorrow = addDays(today, 1);
const yesterday = addDays(today, -1);
const planned = (date, more = 'removed_at is null and moved_to is null') => count(`vocabulary_plan_entries where date = '${date}' and ${more}`);
const until = async (test, what) => { for (let i = 0; i < 60; i += 1) { if (await test()) { check(true, what); return; } await sleep(100); } check(false, what); };
/** Everything about words that a plan must leave alone. */
const rest = () => sql("select (select count(*) from vocabulary_assessments), (select count(*) from vocabulary_collection_words), (select string_agg(vocabulary_word_id::text || coalesce(next_review_at::text, '') || is_active, ',' order by id) from user_vocabularies)");
const rows = () => evaluate("document.querySelectorAll('.vs-plan-list .vs-plan-row').length");
const ready = () => waitFor("!!document.querySelector('.vs-plan')", 'the day');
const pickRows = async (n) => { await waitFor(`document.querySelectorAll('.vs-item .vs-pick input').length >= ${n}`, 'rows to choose'); await evaluate(`[...document.querySelectorAll('.vs-item .vs-pick input')].slice(0, ${n}).forEach((b) => b.click())`); };
const dialogDay = (date) => evaluate(`[...document.querySelectorAll('dialog .vs-days button')].find((b) => b.innerText === ${JSON.stringify(dayName(date, today))}).click()`);

await run(async () => {
  await part('An empty day, filled with one click', async () => {
    const before = rest();
    await open(PLANNER);
    await says('No words planned for today yet');
    check((await text('.vs-plan-bar h1')) === longDay(today), `it opens on ${longDay(today)}`);
    await layout('empty day');
    await shot('empty');
    await click('Choose 10 words for me');
    await until(() => planned(today) === 10, 'ten words are chosen');
    await waitFor("document.querySelectorAll('.vs-plan-list .vs-plan-row').length === 10");
    await shot('chosen');
    await click('Undo');
    await until(() => planned(today) === 0, 'undo takes them off again');
    check(rest() === before, 'none of it touches My Words, status, collections or reviews');
  });

  await part('Picking words for a day in the library', async () => {
    await open(`${PLANNER}/${tomorrow}`);
    await click('Pick words myself');
    await pickRows(3);
    await layout('picking');
    await shot('picking');
    await click('Plan for tomorrow');
    await ready();
    check(planned(tomorrow) === 3 && (await evaluate('location.pathname')).endsWith(tomorrow), 'the words are planned for tomorrow, and the day is open again');
    check((await page()).includes('Study these today instead') && !(await page()).includes('Start learning'), 'a future day waits');
    await open(HOME);
    await says('Select');
    check(!(await evaluate("!!document.querySelector('.vs-bulk')")), 'the list is back to normal afterwards');
  });

  await part('Planning from a selection, a word, a collection and quick sort', async () => {
    await open(`${HOME}?topic=qa`);
    await click('Select');
    await pickRows(2);
    await click('Plan');
    await says('This only plans the words');
    await layout('plan dialog');
    await shot('dialog');
    await dialogDay(today);
    await until(() => planned(today) === 2, 'two selected words are on today');
    await open(`${HOME}?topic=qa`);
    await waitFor("document.querySelectorAll('.vs-item').length > 5");
    await evaluate("document.querySelectorAll('.vs-item .vs-open')[4].click()");
    await waitFor("!!document.querySelector('.vs-panel-actions')");
    await evaluate("[...document.querySelectorAll('.vs-panel-actions button')].find((b) => b.innerText === 'Plan').click()");
    await waitFor("!!document.querySelector('dialog[open]')");
    await dialogDay(today);
    await until(() => planned(today) === 3, 'an open word can be planned');

    sql(`with c as (insert into vocabulary_collections (id, user_id, name, kind, sort_order, created_at, updated_at) select gen_random_uuid(), user_id, 'Trip', 'Custom', 0, now(), now() from user_profiles limit 1 returning id)
      insert into vocabulary_collection_words (collection_id, vocabulary_word_id, added_at) select c.id, w.id, now() from c, (select min(id::text)::uuid id from vocabulary_words where is_active and difficulty_level = 'C1' group by lemma order by lemma limit 25) w`);
    await open(`${HOME}/collections`);
    await waitFor("document.querySelector('.vs-tile')?.innerText.includes('Trip')");
    await click('Plan');
    await says('Words already planned are counted');
    await shot('spread');
    const start = addDays(today, 3);
    await dialogDay(start);
    await until(() => [0, 1, 2].map((n) => planned(addDays(start, n))).join() === '10,10,5', 'a collection of 25 is spread over three days');
    await press('u');

    await open(`${HOME}/sort?level=B1&size=20`);
    await click('Start with');
    await waitFor("!!document.querySelector('.vs-sort-card h1')");
    await click('Plan');
    await waitFor("!!document.querySelector('dialog[open]')");
    await dialogDay(today);
    await until(() => planned(today) === 4, 'the word on the quick sort card can be planned');
    await layout('quick sort');
  });

  await part('Studying the day', async () => {
    const reviewsBefore = count('vocabulary_review_attempts');
    await open(PLANNER);
    await ready();
    await click('Start learning: 4 words');
    await waitFor("!!document.querySelector('.vs-play')", 'the session');
    const kind = `plan:${today}`;
    const session = await kept(kind);
    check(session.step === 'cards' && session.words.length === 4, "the lesson has exactly the day's four words");
    await play({ kind, upTo: 6 });
    await click('Stop practising');
    await ready();
    const half = await text('.vs-figures');
    check(count(`vocabulary_plan_entries where date = '${today}' and studied_at is not null`) > 0, `stopping halfway keeps the progress on the server (${half.replaceAll('\n', ' ')})`);
    await shot('halfway');
    await evaluate("localStorage.removeItem(Object.keys(localStorage).find((k) => k.startsWith('vocab-running:')))");
    await open(PLANNER);
    await ready();
    const left = 4 - count(`vocabulary_plan_entries where date = '${today}' and studied_at is not null`);
    check(left === 0 ? (await page()).includes('Take the daily exam') : (await page()).includes(`Continue: ${left} word`), `on another device the rest is offered (${left} left)`);
    sql(`update vocabulary_plan_entries set studied_at = null, recalled_at = null where date = '${today}'`);
    await open(PLANNER);
    await click('Start learning: 4 words');
    await waitFor("!!document.querySelector('.vs-play')");
    await play({ kind });
    await click('Start the exam');
    await play({ kind });
    await says('Day finished. Exam: 8 of 8 right');
    await click('Back to the day');
    await ready();
    check((await text('.vs-figures')).replace(/\s+/g, ' ').startsWith('4 Planned 4 Studied'), 'all four are studied');
    check(count(`vocabulary_plan_entries where date = '${today}' and recalled_at is not null`) === 4, 'and recalled');
    check(count('vocabulary_review_attempts') > reviewsBefore, 'the answers went to the review schedule');
    check(count('vocabulary_assessments') === 0 && (await text('.vs-figures')).includes('0\nRetained'), 'nothing was marked as known or mastered');
    await shot('done');
    await open(HOME);
    await says('Start today’s session');
  });

  await part('Games, listening and one section', async () => {
    await open(PLANNER);
    await ready();
    await click('Games');
    await says('4 chosen words');
    check((await page()).includes('Context trainer'), 'the day opens in every activity');
    await open(PLANNER);
    await ready();
    await click('Listen');
    await says('1 of 4');
    check(true, 'and in walk and listen');
    sql(`update vocabulary_plan_entries set studied_at = null, recalled_at = null where date = '${today}'`);
    await open(PLANNER);
    await ready();
    await click('Games');
    await says('Match');
    await evaluate("[...document.querySelectorAll('.vs-option')].find((b) => b.innerText.startsWith('Match')).click()");
    await click('Start: Match');
    await waitFor("!!document.querySelector('.vs-play')");
    await play();
    await until(() => planned(today, 'studied_at is not null') === 4 && planned(today, 'recalled_at is not null') === 0, 'a matching game counts as studied, but not as recalled');
  });

  await part('Moving, taking off and undo', async () => {
    await open(`${PLANNER}/${tomorrow}`);
    await ready();
    const before = await rows();
    await evaluate("document.querySelector('.vs-plan-row [aria-label^=Take]').click()");
    await until(() => planned(tomorrow) === before - 1, 'one click takes a word off');
    await click('Undo');
    await until(() => planned(tomorrow) === before, 'and undo puts it back');
    await waitFor(`document.querySelectorAll('.vs-plan-list .vs-plan-row').length === ${before}`);
    await click('Select several');
    await click('Select all');
    await layout('selecting');
    await shot('selecting');
    await click('Move');
    await waitFor("!!document.querySelector('dialog[open]')");
    const later = addDays(today, 6);
    await dialogDay(later);
    await until(() => planned(tomorrow) === 0 && planned(later) === before, 'several words move together');
    await click('Undo');
    await until(() => planned(tomorrow) === before && planned(later) === 0, 'and come back together');
  });

  await part('The past keeps its list', async () => {
    sql(`update vocabulary_plan_entries set date = '${yesterday}' where date = '${tomorrow}' and removed_at is null; delete from vocabulary_plan_entries where date = '${tomorrow}'`);
    await open(PLANNER);
    await says('3 words from earlier days weren’t studied');
    await shot('unfinished');
    await click('Move to today');
    await until(() => planned(today) === 7, 'unfinished words come to today when asked');
    await click('Yesterday');
    await says('Moved to today');
    check((await text('.vs-figures')).startsWith('3\nPlanned\n0'), 'yesterday still shows what was planned');
    await layout('past day');
    await shot('past');
    await click('Study this day’s words again');
    await waitFor("!!document.querySelector('.vs-play')");
    check((await kept(`plan:${yesterday}`)).words.length === 3, "a past day's words can be studied again");
    await click('Stop practising');
    await waitFor(`location.pathname.endsWith('${yesterday}')`);
  });

  await part('Settings do the work once a day', async () => {
    await open(PLANNER);
    await ready();
    await waitFor("!!document.querySelector('.vs-plan-bar summary')");
    await evaluate("document.querySelector('.vs-plan-bar summary').click()");
    await layout('settings');
    await shot('settings');
    await evaluate("(() => { const s = document.querySelector('.vs-plan-bar select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '20'); s.dispatchEvent(new Event('change', { bubbles: true })); })()");
    await until(() => sql('select new_per_day from vocabulary_plan_settings') === '20', 'twenty new words a day');
    await evaluate("document.querySelectorAll('.vs-plan-bar .vs-menu input')[0].click()");
    await until(() => planned(today, "kind = 'New' and removed_at is null and moved_to is null") === 20, 'today is filled up to twenty at once');
    await open(PLANNER);
    await ready();
    await evaluate("document.querySelector('.vs-plan-row [aria-label^=Take]').click()");
    await until(() => planned(today, "kind = 'New' and removed_at is null and moved_to is null") === 19, 'a word taken off');
    await send('Page.reload');
    await ready();
    await sleep(600);
    check(planned(today, "kind = 'New' and removed_at is null and moved_to is null") === 19, 'stays off after a reload');
  });

  await part('Week, month and every screen size', async () => {
    for (const size of Object.keys(SIZES)) {
      await resize(size);
      for (const [path, name] of [['', 'day'], ['?view=week', 'week'], ['?view=month', 'month'], [`/${yesterday}`, 'past'], [`/${addDays(today, 20)}`, 'future']]) {
        await open(PLANNER + path);
        await waitFor("!!document.querySelector('.vs-plan, .vs-week, .vs-month')", name);
        await sleep(200);
        await layout(name);
        await shot(`page-${name}`);
      }
    }
    await open(`${PLANNER}?view=month`);
    await waitFor("!!document.querySelector('.vs-month')");
    await evaluate("document.querySelector('.vs-month .is-today').click()");
    await ready();
    check(await evaluate('location.pathname + location.search') === PLANNER, 'a day in the month opens');
    await click('Tomorrow');
    await click('Next day');
    await waitFor(`location.pathname.endsWith('${addDays(today, 2)}')`);
    await click('Previous day');
    await waitFor(`location.pathname.endsWith('${tomorrow}')`);
    check(true, 'and the days can be walked through');
    await open(`${HOME}?topic=qa`);
    await click('Select');
    await pickRows(2);
    await layout('selection on a phone');
    await shot('selection');
    await open(`${HOME}/sort?start=1`);
    await waitFor("!!document.querySelector('.vs-sort-card h1')");
    await layout('quick sort on a phone');
    await shot('sort');
  });
});
