/*
 * End-to-end check of studying one day of the planner: cards with swipes and
 * keys, recall, the repeat round, the exam, the weekly exam, the month's
 * colours, spreading words, listening and the reminder.
 * Same demo as the other vocabulary tests.
 */
import { addDays, weekOf } from '../src/components/vocab/plan.js';
import { sleep } from './browser.mjs';
import { HOME, browser, check, count, kept, layout, page, part, play, run, says, sql, text } from './studio.mjs';

const { evaluate, waitFor, click, open, press, resize, shot, send } = browser;
const PLANNER = `${HOME}/planner`;
const today = sql("select (now() at time zone 'Asia/Tbilisi')::date");
const kind = `plan:${today}`;
const until = async (test, what) => { for (let i = 0; i < 80; i += 1) { if (await test()) { check(true, what); return; } await sleep(100); } check(false, what); };
const ready = () => waitFor("!!document.querySelector('.vs-plan')", 'the day');
const place = () => text('.vs-play .vs-row .vs-muted');
const isTurned = () => evaluate("!!document.querySelector('.vs-flash.is-turned')");
/** A finger on the card: real touch events, as a phone sends them. */
const swipe = async (dx, dy = 0) => {
  const { x, y } = JSON.parse(await evaluate("(() => { const r = document.querySelector('.vs-flash').getBoundingClientRect(); return JSON.stringify({ x: r.x + r.width / 2, y: r.y + r.height / 2 }); })()"));
  const at = (i) => [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }];
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  if (dx || dy) for (let i = 1; i <= 8; i += 1) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i) }); await sleep(12); }
  if (Math.abs(dx) > 90) await shot('swiping');
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(150);
};
const isPicture = "document.querySelector('.vs-picture')?.innerText";

await run(async () => {
  await part('Start, and cards with a finger', async () => {
    await resize('phone');
    sql(`insert into vocabulary_plan_entries (user_id, date, vocabulary_word_id, kind, added_at) select (select user_id from user_profiles limit 1), '${today}', id, 'New', now() from (select distinct on (lemma) id, lemma from vocabulary_words where is_active and part_of_speech = 'Noun' and lemma in ('beach', 'bridge', 'spoon', 'island', 'mirror', 'deadline', 'warranty') order by lemma) w`);
    await open(PLANNER);
    await ready();
    await layout('day');
    await shot('day');
    await click('Start learning: 7 words');
    await waitFor("!!document.querySelector('.vs-flash')", 'the first card');
    await layout('card');
    await shot('card');
    const attempts = count('vocabulary_review_attempts');
    await swipe(0);
    check(await isTurned(), 'a tap turns the card');
    await layout('turned');
    await shot('card-turned');
    await swipe(4, -140);
    check((await place()) === '1 of 7', 'scrolling up and down does not rate it');
    await swipe(30);
    check((await place()) === '1 of 7', 'a short move does not either');
    await swipe(170);
    check((await place()) === '2 of 7', 'swiping right goes on to the next word');
    await swipe(0);
    await swipe(-170);
    check((await place()) === '3 of 7', 'and so does swiping left');
    const { tally } = (await kept(kind)).progress;
    check(tally.results.filter(([, ok]) => !ok).length === 1, 'which counts as forgotten');
    check(count('vocabulary_review_attempts') === attempts, 'turning cards of new words is no review yet');

    await evaluate("document.querySelector('.vs-card-menu summary').click()");
    await layout('card options');
    await shot('card-options');
    await evaluate("[...document.querySelectorAll('.vs-card-menu input')].slice(0, 3).forEach((b) => b.click())");
    await evaluate("document.querySelector('.vs-card-menu').removeAttribute('open')");
    await swipe(0);
    check((await text('.vs-flash')).includes('Translation') && !/[ა-ჰ]/.test(await text('.vs-flash')), 'translation, definition and example can stay hidden');
    await click('Translation');
    check(/[ა-ჰ]/.test(await text('.vs-flash')), 'until they are asked for');
    await shot('card-hidden');
    await evaluate("document.querySelector('.vs-card-menu summary').click()");
    await evaluate("[...document.querySelectorAll('.vs-card-menu input')].slice(0, 3).forEach((b) => b.click())");
    await evaluate("(() => { const s = document.querySelector('.vs-card-menu select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'ka'); s.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('.vs-card-menu').removeAttribute('open'); })()");
    check(await evaluate("document.querySelector('.vs-flash .vs-prompt').lang") === 'ka', 'cards can start from Georgian');
  });

  await part('Keys, leaving and continuing', async () => {
    await resize('desktop');
    const before = await place();
    if (!(await isTurned())) await press(' ');
    await press('ArrowDown');
    await until(async () => (await place()) !== before, 'an arrow key rates the card');
    check((await kept(kind)).progress.tally.unsure.length > 0, 'down is “not sure”');
    const at = await place();
    await click('Stop practising');
    await ready();
    await waitFor(`document.querySelector('.vs-plan').innerText.includes('Continue: Flashcards, ${at}')`, 'the place on the button');
    check(true, `one button continues at “Flashcards, ${at}”`);
    await click('Continue: Flashcards');
    await waitFor("!!document.querySelector('.vs-flash')");
    check((await place()) === at, 'and the lesson is where it was');
    const pictures = new Set();
    while (await evaluate("!!document.querySelector('.vs-flash')")) {
      const now = await place();
      if (!(await isTurned())) await press(' ');
      pictures.add(await evaluate(isPicture));
      await press('ArrowRight');
      await waitFor(`!document.querySelector('.vs-flash') || document.querySelector('.vs-play .vs-row .vs-muted').innerText !== ${JSON.stringify(now)}`);
    }
    check(pictures.size > 1, `words for things have a picture (${[...pictures].filter(Boolean).join(' ')})`);
  });

  await part('Recall, only the missed words again, exam', async () => {
    check((await kept(kind)).step === 'recall', 'after the cards comes active recall');
    const attempts = count('vocabulary_review_attempts');
    await play({ kind, upTo: 7, wrong: (n) => n === 1 || n === 3, shots: 'recall' });
    const { step, questions } = await kept(kind) ?? {};
    check(step === 'repeat' && questions.length === 2, 'the repeat round has just the two missed words');
    check(count('vocabulary_review_attempts') === attempts + 7, 'the first typed answer of each word went to the review schedule');
    await play({ kind, wrong: (n) => n === 0, shots: 'repeat' });
    await says('Now the daily exam');
    await resize('phone');
    await waitFor("document.querySelector('.vs').getBoundingClientRect().bottom <= innerHeight + 1", 'the page to follow the new size');
    await layout('before the exam');
    await shot('before-exam');
    await click('Start the exam');
    await waitFor("!!document.querySelector('.vs-play .vs-bar')");
    check(!(await page()).includes('Hint'), 'no hints in the exam');
    const seen = await play({ kind, upTo: 5, shots: 'exam' });
    await send('Page.reload');
    await waitFor("!!document.querySelector('.vs-play .vs-bar')", 'the exam after a reload');
    check((await place()) === '6 of 12', 'a reload keeps the place in the exam');
    await play({ kind, wrong: (n) => n === 2 });
    await says('Day finished. Exam: 11 of 12 right');
    check(seen.size > 1 && (await page()).includes('To look at again'), 'different kinds of questions, and what to look at again');
    await layout('finished');
    await shot('finished');
    await until(() => sql('select kind || questions || correct from vocabulary_exams') === 'Daily1211', 'the result is saved once');
    check(count('vocabulary_assessments') === 0 && count("user_vocabularies where learning_status = 'Mastered'") === 0, 'no word became known or mastered');
    await click('Practise these again');
    await waitFor("!!document.querySelector('.vs-play .vs-bar')");
    await play({ kind: `${kind}:repeat` });
    await click('Back to the day');
    await ready();
    await says('Exam 11/12');
    check((await page()).includes('Study this day’s words again'), 'the day is complete');
    await shot('day-finished');
  });

  await part('Every activity from the day', async () => {
    await open(PLANNER);
    await ready();
    for (const [name, key] of [['Flashcards', 'cards'], ['Recall', 'recall'], ['Exam', 'exam']]) {
      await evaluate(`[...document.querySelectorAll('.vs-ways button')].find((b) => b.innerText.startsWith('${name}')).click()`);
      await waitFor("!!document.querySelector('.vs-play .vs-bar')", name);
      const lesson = await kept(`${kind}:${key}`);
      check(lesson.step === key && lesson.words.length === 7, `${name} opens with one tap, with the day’s words only`);
      await click('Stop practising');
      await ready();
    }
    await click('Listen');
    await says('Words for today');
    await click('Next word');
    check((await page()).includes('2 of 7') && (await page()).includes('5 times'), 'the playlist has the day’s words');
    await layout('playlist');
    await shot('playlist');
    await click('Back to the day');
    await ready();
    await click('Listen');
    await says('2 of 7');
    check(true, 'and goes on where it stopped');
  });

  await part('Week and month', async () => {
    const earlier = addDays(weekOf(today)[0], -7);
    sql(`insert into vocabulary_plan_entries (user_id, date, vocabulary_word_id, kind, added_at, studied_at) select (select user_id from user_profiles limit 1), '${earlier}'::date + (n % 5)::int, id, 'New', now(), case when n < 24 then now() - interval '8 days' end from (select id, row_number() over (order by lemma) n from (select distinct on (lemma) id, lemma from vocabulary_words where is_active and difficulty_level = 'B2' and part_of_speech = 'Verb' order by lemma limit 30) x) w`);
    await open(`${PLANNER}?view=week`);
    await waitFor("!!document.querySelector('.vs-week')");
    await layout('week');
    await shot('week');
    await click('Weekly exam');
    await waitFor("!!document.querySelector('.vs-play .vs-bar')", 'the weekly exam');
    const exam = await kept(`${kind}:exam`);
    check(exam.kind === 'Weekly' && exam.questions.length === 25 && exam.words.length === 25, 'it asks 25 words of this week and the weeks before');
    await play({ kind: `${kind}:exam`, wrong: (n) => n < 5 });
    await says('Weekly exam: 20 of 25 right');
    await layout('weekly result');
    await until(() => sql("select date || ' ' || correct from vocabulary_exams where kind = 'Weekly'") === `${weekOf(today)[0]} 20`, 'the result belongs to the week');
    await click('Back to the day');
    await says('Last result: 20 of 25 right');
    if (weekOf(today)[6] !== today) {
      const free = weekOf(today).filter((d) => d > today).length;
      await click('Fill');
      await until(() => count(`vocabulary_plan_entries where date > '${today}' and removed_at is null and kind = 'New'`) === 10 * free, `the rest of the week is filled at once (${free} days)`);
    }
    for (const size of ['desktop', 'phone']) {
      await resize(size);
      await open(`${PLANNER}?view=month`);
      await waitFor("!!document.querySelector('.vs-month')");
      await layout('month');
      await shot('month');
    }
    check(await evaluate("document.querySelector('.vs-month .is-today').className").then((c) => c.includes('is-heat-2')), 'today has the colour of seven studied words');
    check((await text('.vs-month .is-today')).includes('11/12'), 'and shows its exam');
  });

  await part('A year', async () => {
    for (const size of ['desktop', 'laptop', 'phone']) {
      await resize(size);
      await open(`${PLANNER}?view=year`);
      await waitFor("!!document.querySelector('.vs-year')");
      await layout('year');
      await shot('year');
    }
    check(await evaluate("document.querySelectorAll('.vs-year-days button').length") === 371, 'the year has 53 weeks');
    check(await evaluate("(() => { const r = document.querySelector('.vs-year .is-today').getBoundingClientRect(); return r.left > 0 && r.right <= innerWidth; })()"), 'a phone starts at the newest weeks');
    const studied = count(`vocabulary_plan_entries where studied_at is not null and removed_at is null and date <= '${today}'`);
    check((await page()).includes(`${studied} words studied`), `the total is what the lists hold (${studied} words)`);
    check(await evaluate("document.querySelector('.vs-year .is-today').className.includes('is-heat-2')"), 'today has the same colour as in the month');
    const earlier = addDays(weekOf(today)[0], -7);
    await evaluate(`document.querySelector('[data-date="${earlier}"]').click()`);
    await says(String(sql(`select count(*) || ' words planned, ' || count(studied_at) || ' studied' from vocabulary_plan_entries where date = '${earlier}'`)));
    check(true, 'a tap says what was studied');
    await evaluate(`document.querySelector('[data-date="${earlier}"]').focus()`);
    await press('ArrowDown');
    check(await evaluate('document.activeElement.dataset.date') === addDays(earlier, 1), 'arrow keys move between days');
    await click('Open this day');
    await waitFor(`location.pathname.endsWith('/planner/${addDays(earlier, 1)}')`);
    check(true, 'and the day opens');
    await open(`${PLANNER}?view=year`);
    await waitFor("!!document.querySelector('.vs-year')");
    await click('Previous year');
    await says('Nothing studied in this year yet');
    await click('Next year');
    await says('words studied');
  });

  await part('Spreading words around what is planned', async () => {
    const start = addDays(today, 20);
    const planned = (n) => count(`vocabulary_plan_entries where date = '${addDays(start, n)}' and removed_at is null`);
    sql(`insert into vocabulary_plan_entries (user_id, date, vocabulary_word_id, kind, added_at) select (select user_id from user_profiles limit 1), '${start}', id, 'New', now() from (select distinct on (lemma) id, lemma from vocabulary_words where is_active and difficulty_level = 'C1' and part_of_speech = 'Noun' order by lemma limit 3) w`);
    await open(`${HOME}?topic=qa`);
    await click('Select');
    await waitFor("document.querySelectorAll('.vs-item .vs-pick input').length >= 7");
    await evaluate("[...document.querySelectorAll('.vs-item .vs-pick input')].slice(0, 7).forEach((b) => b.click())");
    await click('Plan');
    await waitFor("!!document.querySelector('dialog[open] select')", 'the choice of words a day');
    await evaluate("(() => { const s = document.querySelector('dialog select'); if (!document.querySelector('dialog input[type=checkbox]').checked) document.querySelector('dialog input[type=checkbox]').click(); })()");
    await sleep(500);
    await evaluate("(() => { const s = document.querySelector('dialog select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '5'); s.dispatchEvent(new Event('change', { bubbles: true })); })()");
    await layout('spread');
    await shot('spread');
    await evaluate(`(() => { const d = document.querySelector('dialog input[type=date]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(d, '${start}'); d.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await until(() => [0, 1].map(planned).join() === '5,5', 'seven words fill a day that had three, then the next');
  });

  await part('Reminder, and undo followed at once by choosing', async () => {
    await open(PLANNER);
    await ready();
    await waitFor("!!document.querySelector('.vs-plan-bar summary')");
    await evaluate("document.querySelector('.vs-plan-bar summary').click()");
    await layout('settings');
    await click('Daily reminder');
    await waitFor("!!document.querySelector('dialog[open]')");
    await layout('reminder');
    await shot('reminder');
    const links = JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('dialog a')].map((a) => a.href))"));
    check(links[0].includes('recur=RRULE%3AFREQ%3DDAILY') && decodeURIComponent(links[1]).includes('T190000'), 'a daily event at 19:00 for Google and other calendars');
    const later = addDays(today, 40);
    await open(`${PLANNER}/${later}`);
    await click('Choose 10 words for me');
    await until(() => count(`vocabulary_plan_entries where date = '${later}' and removed_at is null`) >= 10, 'ten words chosen');
    await click('Undo');
    await click('Choose 10 words for me'); // the moment the button is back
    await until(() => count(`vocabulary_plan_entries where date = '${later}' and removed_at is null`) === 10, 'and chosen again right after an undo');
  });
});
