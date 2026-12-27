/*
 * The Listening Studio in a browser: a whole lesson, words, marks, the planner and grammar lessons.
 * It empties the demo learner's listening first.
 *
 *   DEMO_NAME=grammar DEMO_PORTS=30 ./demo-english.sh        (in one terminal)
 *   DEMO_NAME=grammar DEMO_PORTS=30 npm run e2e:listening    (in client/)
 */
import { readFileSync } from 'node:fs';
import { sleep } from './browser.mjs';
import { browser, check, layout, page, part, run, says, sql, text } from './studio.mjs';

const HOME = '/english/listening';
const { evaluate, waitFor, click, type, open, resize, shot } = browser;
const lesson = (slug) => JSON.parse(readFileSync(new URL(`../../personal-english-coach/backend/src/PersonalEnglishCoach.Application/Listening/Content/Lessons/${slug}.json`, import.meta.url), 'utf8'));
const until = async (test, what) => { for (let i = 0; i < 100; i += 1) { if (await test()) { check(true, what); return; } await sleep(100); } check(false, what); };
const events = (where = 'true') => Number(sql(`select count(*) from listening_events where ${where}`));

sql('delete from listening_events; delete from listening_items; delete from listening_collections; delete from listening_settings; delete from user_listening_attempts');

await run(async () => {
  await part('Finding things', async () => {
    await resize('desktop');
    await open(`${HOME}/explore`);
    await says('lessons with exercises');
    await type('.vs-search input', 'api interview');
    await waitFor("document.querySelector('.ls-cards').innerText.includes('API') || document.querySelector('.ls-cards').innerText.toLowerCase().includes('interview')", 'results');
    check((await evaluate("location.search")).includes('q=api'), 'a search is part of the address');
    await open(`${HOME}/explore?level=C1&kind=Lesson`);
    await says('results of');
    check(await evaluate("[...document.querySelectorAll('.ls-card .ls-level')].every((l) => l.innerText === 'C1')"), 'filters fit together');
    await evaluate("document.querySelector('.ls-open').click()");
    await waitFor("!!document.querySelector('.gs-over .ls-steps')", 'the lesson over the list');
    await click('Back');
    await waitFor("!document.querySelector('.gs-over') && location.search.includes('level=C1')", 'the list with its filters');
    check(true, 'going back keeps the filters');
  });

  await part('A whole lesson', async () => {
    const l = lesson('standup-qa');
    await open(`${HOME}/explore?open=l:standup-qa`);
    await click('Listen without the text');
    await waitFor("!!document.querySelector('.ls-player.is-large')");
    check(!(await text('.gs-over')).includes(l.lines[4].text), 'the first time there is no text');
    await click('Answer the questions');
    await waitFor("!!document.querySelector('.ls-question')");
    // The first one wrong, the others right.
    await evaluate(`(() => { const right = ${JSON.stringify(l.questions.map((q) => q.answer))}; document.querySelectorAll('.ls-question').forEach((f, i) => [...f.querySelectorAll('label')].find((o) => (o.innerText.trim() === right[i]) === (i > 0)).querySelector('input').click()); })()`);
    await click('Check my answers');
    await says(`${l.questions.length - 1} of ${l.questions.length} right`);
    await until(() => events(`activity = 'Questions' and correct = ${l.questions.length - 1}`) === 1, 'the server graded the answers the same');
    await until(() => Number(sql('select count(*) from user_listening_attempts')) === 1, 'the older progress page counts it too');
    await click('Listen again with the text');
    await says(l.lines[4].text);
    await evaluate("[...document.querySelectorAll('.ls-word')].find((w) => w.innerText.startsWith('testing')).click()");
    await waitFor("document.querySelector('.ls-words .ls-found')?.innerText.toLowerCase().includes('test')", 'the word that was tapped');
    check(true, 'a tap on a word looks it up');
    await click('Fill in the missing words');
    await waitFor("!!document.querySelector('.ls-gaps input')");
    const words = l.gaps.flatMap((g) => g.words);
    await evaluate(`(() => { const words = ${JSON.stringify(words)}; document.querySelectorAll('.ls-gaps input').forEach((el, i) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, i ? words[i].toLowerCase() : 'wrong'); el.dispatchEvent(new Event('input', { bubbles: true })); }); })()`);
    await click('Check');
    await says(`${l.gaps.length - 1} of ${l.gaps.length} right`);
    await click('Write whole sentences');
    for (const [i, line] of l.dictation.entries()) {
      await says(`${i + 1} of ${l.dictation.length}`);
      await type('.ls-step textarea', i ? l.lines[line].text.toLowerCase() : 'something else');
      await click('Check');
      await waitFor("!!document.querySelector('.ls-step .vs-verdict')");
      if (!i) check(await evaluate("document.querySelectorAll('.ls-step u').length > 0"), 'missed words are marked');
      await click(i + 1 === l.dictation.length ? 'See the result' : 'Next sentence');
    }
    await says(`${l.dictation.length - 1} of ${l.dictation.length} right`);
    await click('Practise speaking');
    await click('Done');
    await waitFor("!!document.querySelector('.gs-points')");
    await type('.ls-step textarea', 'The team talked about their work.');
    await click('Keep in my notes');
    await click('I’ve told it');
    await says('What your answers show');
    await click('Most of it');
    await click('About right');
    await until(() => sql("select understood || ' ' || difficulty || ' ' || (completed_at is not null) || ' ' || (note like 'My retelling%') from listening_items where item_key = 'l:standup-qa'") === '4 2 true true', 'opinion, note and completion are saved');
    await shot('lesson-result');
    for (const activity of ['Gaps', 'Dictation', 'Shadow', 'Retell']) await until(() => events(`activity = '${activity}'`) === 1, `${activity} is recorded`);
    await click('Finish');
    await waitFor("!document.querySelector('.gs-over')");
  });

  await part('Words', async () => {
    await open(`${HOME}/explore?open=l:standup-qa&step=words`);
    await waitFor("!!document.querySelector('.ls-words input')");
    await type('.ls-words input', 'reluctant, zzqxy');
    await click('Look up');
    await waitFor("document.querySelector('.ls-found')?.innerText.includes('Add “zzqxy” myself')", 'a word that isn’t there');
    check((await text('.ls-found')).includes('reluctant'), 'a word that is there');
    const before = Number(sql('select count(*) from user_vocabularies'));
    await evaluate("[...document.querySelectorAll('.ls-found li')].find((li) => li.innerText.includes('reluctant')).querySelector('.vs-btn')?.click()");
    await until(() => Number(sql('select count(*) from user_vocabularies')) === before + 1, 'added to My Words');
    await evaluate("(() => { const s = [...document.querySelectorAll('.ls-found li')].find((li) => li.innerText.includes('reluctant')).querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'Difficult'); s.dispatchEvent(new Event('change', { bubbles: true })); })()");
    await until(() => Number(sql("select count(*) from vocabulary_assessments where status = 'Difficult'")) >= 1, 'a status is saved');
    await click('Plan for a day');
    await click('Tomorrow');
    await until(() => Number(sql('select count(*) from vocabulary_plan_entries')) >= 1, 'the words are planned');
    await click('Add “zzqxy” myself');
    await waitFor("!!document.querySelector('dialog[open] [lang=ka]')", 'the form for an own word');
    await evaluate("document.querySelector('dialog[open]').close()");
    await click('Practise now');
    await waitFor("!!document.querySelector('.ls-play .vs-play')", 'exercises with these words');
    await layout('exercises in a lesson');
    await shot('words-practice');
    check(true, 'the words can be practised at once');
  });

  await part('Marks, collections and the plan', async () => {
    await open(`${HOME}/explore?open=v:S595XIgg4ss&step=finish`);
    await waitFor("!!document.querySelector('.ls-marks')");
    await click('Favourite');
    await click('Later');
    await click('Plan');
    await waitFor("!!document.querySelector('dialog[open] .vs-days')");
    await evaluate("document.querySelector('dialog[open] .vs-days button').click()");
    await click('Collect');
    await type('dialog[open] input', 'Before the interview');
    await click('Create');
    await until(() => Number(sql("select count(*) from listening_collections where name = 'Before the interview'")) === 1, 'a collection is made');
    await evaluate("document.querySelector('dialog[open]')?.close()");
    await until(() => sql("select is_favorite || ' ' || is_later || ' ' || (planned_on is not null) from listening_items where item_key = 'v:S595XIgg4ss'") === 'true true true', 'favourite, later and the day are saved');
    await click('Mark as completed');
    await until(() => sql("select completed_at is not null from listening_items where item_key = 'v:S595XIgg4ss'") === 't', 'completed by hand');
    for (const view of ['favourites', 'later', 'done', 'collections']) { await open(`${HOME}/library?view=${view}`); await waitFor("document.querySelectorAll('.ls-card').length > 0", view); }
    await open(`${HOME}/library?view=history`);
    await waitFor("document.querySelectorAll('.ls-line').length > 0", 'the history');
    check(true, 'everything is in the library');
    await open('/english/vocabulary/planner');
    await says('Verb Patterns');
    await shot('planner-day');
    await open('/english/vocabulary/planner?view=year');
    await waitFor("!!document.querySelector('.vs-year')");
    await layout('year');
    await shot('planner-year');
    check((await text('.vs-card')).length > 0, 'the planner shows listening');
  });

  await part('Trying mistakes again', async () => {
    await open(`${HOME}/practice`);
    await says('you didn’t catch');
    const n = Number((await page()).match(/(\d+) sentences? you/)[1]);
    check(n === 2, `one gap and one dictation wait (${n})`);
    await click('Try them again');
    const l = lesson('standup-qa');
    const lines = [];
    for (let i = 0; i < n; i += 1) {
      await says(`${i + 1} of ${n}`);
      await click('Show me');
      await waitFor("!!document.querySelector('.vs-verdict')");
      const line = await text('.vs-verdict p');
      lines.push(l.lines.findIndex((x) => x.text === line));
      await click(i + 1 === n ? 'See the result' : 'Next sentence');
    }
    check(!lines.includes(-1), 'the sentences are shown');
    await says(`0 of ${n} right`);
    await click('Done');
    await click('Try them again');
    for (let i = 0; i < n; i += 1) {
      await says(`${i + 1} of ${n}`);
      await type('.vs-card textarea', l.lines[lines[i]].text);
      await click('Check');
      await click(i + 1 === n ? 'See the result' : 'Next sentence');
    }
    await says('off your list');
    await click('Done');
    await waitFor("!document.querySelector('.vs').innerText.includes('you didn’t catch')", 'an empty list');
    check(true, 'sentences written correctly leave the list');
  });

  await part('Settings and today', async () => {
    await open(HOME);
    await says('Today’s listening');
    await click('30 min');
    await until(() => sql('select daily_minutes from listening_settings') === '30', 'the length is saved');
    await waitFor("document.querySelectorAll('.ls-today .ls-line').length >= 2", 'a longer session');
    const first = await evaluate("document.querySelector('.ls-today .ls-line .vs-icon').closest('li').querySelector('b').innerText");
    await evaluate("document.querySelector('.ls-today .ls-line .vs-icon').click()");
    await waitFor(`![...document.querySelectorAll('.ls-today .ls-line b')].some((b) => b.innerText === ${JSON.stringify(first)})`, 'another choice');
    check(true, 'one item can be exchanged');
    await open(`${HOME}/progress`);
    await says('Your opinion and your answers');
    check((await page()).includes('Most of it'), 'opinion and answers side by side');
    await shot('progress-filled');
  });

  await part('Grammar lessons', async () => {
    await open('/english/grammar/topics/passive-voice');
    await waitFor("!!document.querySelector('.ls-inline .ls-line')", 'Watch and listen');
    await evaluate("document.querySelector('.ls-inline').scrollIntoView()");
    await shot('grammar-watch');
    await layout('a grammar lesson');
    await evaluate("document.querySelector('.ls-inline .ls-line > a').click()");
    await waitFor("location.pathname === '/english/listening/explore' && !!document.querySelector('.gs-over .ls-steps')", 'the video');
    await click('Back');
    await waitFor("location.pathname === '/english/grammar/topics/passive-voice'", 'the grammar lesson again');
    check(true, 'a video opens from a grammar lesson and leads back');
  });
});
