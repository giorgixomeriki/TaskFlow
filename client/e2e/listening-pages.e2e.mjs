/*
 * Opens every page of the Listening Studio, a lesson and a video in a browser, at desktop, laptop and phone
 * size, and checks the layout.
 *
 *   DEMO_NAME=grammar DEMO_PORTS=30 ./demo-english.sh              (in one terminal)
 *   DEMO_NAME=grammar DEMO_PORTS=30 npm run e2e:listening-pages    (in client/)
 */
import { sleep } from './browser.mjs';
import { SIZES, browser, check, layout, part, run, says } from './studio.mjs';

const HOME = '/english/listening';
const { evaluate, waitFor, open, resize, shot } = browser;
const step = (name) => evaluate(`[...document.querySelectorAll('.ls-steps button')].find((b) => b.innerText.replace(/^\\d+\\s*/, '').trim() === ${JSON.stringify(name)}).click()`);

await run(async () => {
  await part('Every page in every size', async () => {
    for (const size of Object.keys(SIZES)) {
      await resize(size);
      for (const [path, words, name] of [['', 'Chosen for you', 'today'], ['/explore', 'lessons with exercises', 'explore'], ['/levels', 'Your level', 'levels'], ['/topics', 'English for work', 'topics'], ['/topics?view=grammar', 'Tenses', 'topics-grammar'],
        ['/topics?view=grammar&topic=conditionals-overview', 'Open the grammar lesson', 'topic-grammar'], ['/topics?view=words', 'Workplace', 'topics-words'], ['/practice', 'Practise one thing', 'practice'], ['/library', 'My library', 'library'], ['/progress', 'The last twelve weeks', 'progress']]) {
        await open(HOME + path);
        await says(words);
        if (!path) await waitFor("document.querySelectorAll('.ls-today .ls-line').length > 0", 'a session for today');
        await layout(name);
        await shot(name);
      }
      await evaluate("Object.keys(localStorage).filter((k) => k.startsWith('listening-')).forEach((k) => localStorage.removeItem(k))"); // the steps are remembered
      await open(`${HOME}/standup-qa`);
      await says('Words you will hear');
      await waitFor("document.querySelectorAll('.ls-found li').length >= 6", 'the words of the lesson');
      for (const [name, sign] of [['Words', '.ls-found'], ['Listen', '.ls-player'], ['Questions', '.ls-question'], ['Text', '.ls-text'], ['Gaps', '.ls-gaps'], ['Dictation', '.ls-step textarea'], ['Shadow', '.ls-say'], ['Retell', '.gs-points'], ['Finish', '.ls-results']]) {
        await step(name);
        await waitFor(`!!document.querySelector('.gs-over ${sign}')`, name);
        await layout(`lesson ${name}`);
        if (size === 'desktop') { const cut = await evaluate("(() => { const n = document.querySelector('.ls-steps'); return n.scrollWidth - n.clientWidth; })()"); if (cut > 1) check(false, `the steps are cut off by ${cut} pixels`); }
        await shot(`lesson-${name.toLowerCase().replaceAll(' ', '-')}`);
      }
      await open(`${HOME}/explore?open=v:S595XIgg4ss`);
      await waitFor("!!document.querySelector('.ls-frame iframe, .ls-problem')", 'the video or a link to it');
      for (const name of ['Main idea', 'Subtitles', 'Dictation', 'Shadow', 'Retell', 'Words']) { await step(name); await sleep(50); await layout(`video ${name}`); await shot(`video-${name.toLowerCase().replaceAll(' ', '-')}`); }
      check(true, `all pages at ${size} size`);
    }
  });
});
