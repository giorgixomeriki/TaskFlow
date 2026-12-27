/*
 * Opens every page of Grammar Studio in a browser, at desktop, laptop and phone
 * size, and checks its layout. It answers nothing, so it can run next to the others.
 *
 *   DEMO_NAME=grammar DEMO_PORTS=30 ./demo-english.sh            (in one terminal)
 *   DEMO_NAME=grammar DEMO_PORTS=30 npm run e2e:grammar-pages    (in client/)
 */
import { sleep } from './browser.mjs';
import { COMPARISONS, SIZES, TOPICS, browser, check, layout, part, run, says } from './studio.mjs';

const GRAMMAR = '/english/grammar';
const { evaluate, waitFor, click, open, resize, shot } = browser;
const follow = async (label) => { const link = `[...document.querySelectorAll('.vs a')].filter((a) => !a.closest('[inert]')).find((a) => a.innerText.trim().startsWith(${JSON.stringify(label)}))`; await waitFor(`!!${link}`, `link “${label}”`); await evaluate(`${link}.click()`); };

await run(async () => {
  await part('Every page in every size', async () => {
    for (const size of Object.keys(SIZES)) {
      await resize(size);
      for (const [path, words, name] of [['', 'Today’s grammar', 'overview'], ['/topics', 'In the order they build', 'topics'], ['/topics?view=categories', 'Tenses and aspect', 'categories'], ['/compare', 'Easy to confuse', 'compare'], ['/practice', 'My mistakes', 'practice'], ['/sheets', 'Irregular verbs', 'sheets'], ['/sheets/modals', 'What they say', 'sheet'], ['/sheets/word-forms', 'Adjective to adverb', 'sheet-words'], ['/sheets/qa', 'A stand-up', 'sheet-qa'], ['/sheets/joining', 'Time and condition', 'sheet-joining'], ['/topics?category=GeorgianMistakes', 'It is cold', 'purpose'], ['/sheets/advanced', 'More formal', 'sheet-advanced'], ['/progress', 'By category', 'progress']]) {
        await open(GRAMMAR + path);
        await says(words);
        await layout(name);
        await shot(name);
      }
      for (const slug of ['past-simple-vs-present-perfect', 'passive-voice', 'articles', 'pronouns', 'inversion', 'bug-reports', 'narrative-tenses', 'georgian-prepositions']) {
        await open(`${GRAMMAR}/topics/${slug}`);
        await waitFor("!!document.querySelector('.gs-over .gs-visual')", 'the visuals');
        await layout(slug);
        await shot(`topic-${slug}`);
        await evaluate("document.querySelector('.gs-over .gs-visual').scrollIntoView()");
        await shot(`topic-${slug}-visual`);
        await evaluate("document.querySelector('.gs-over .gs-forms').scrollIntoView()");
        await shot(`topic-${slug}-forms`);
      }
      await open(`${GRAMMAR}/compare/past-simple-present-perfect`);
      await waitFor("!!document.querySelector('.gs-over .gs-sides')");
      await layout('a comparison');
      await shot('comparison');
    }
    check(true, 'all pages open at desktop, laptop and phone size');
  });

  await part('Every topic and comparison', async () => {
    await resize('phone');
    await open(`${GRAMMAR}/topics`);
    await waitFor(`document.querySelectorAll('.gs-topic').length === ${TOPICS}`, `${TOPICS} topics`);
    const slugs = JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('.gs-topic > a')].map((a) => a.pathname))"));
    for (const path of slugs) {
      await evaluate(`[...document.querySelectorAll('.gs-topic > a')].find((a) => a.pathname === ${JSON.stringify(path)}).click()`);
      await waitFor(`location.pathname === ${JSON.stringify(path)} && !!document.querySelector('.gs-over .gs-forms')`, path);
      await layout(path);
      const left = await evaluate("(document.querySelector('.gs-over').innerText.match(/\\{[savotck]:|undefined|\\[object/g) ?? []).join()");
      if (left) check(false, `${path} shows ${left}`);
      const cut = await evaluate("[...document.querySelectorAll('.gs-timeline text')].filter((t) => { const b = t.getBBox(); return b.x < 0 || b.x + b.width > 600; }).map((t) => t.textContent).join()");
      if (cut) check(false, `${path}: a timeline label is cut off: ${cut}`);
      await click('All topics');
      await waitFor("!document.querySelector('.gs-over')", `the list after ${path}`);
      await sleep(250); // Chrome ignores more than 200 changes of the address in half a minute
    }
    await open(`${GRAMMAR}/compare`);
    await waitFor(`document.querySelectorAll('.vs-option').length === ${COMPARISONS}`, `${COMPARISONS} comparisons`);
    for (const path of JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('a.vs-option')].map((a) => a.pathname))"))) {
      await evaluate(`[...document.querySelectorAll('a.vs-option')].find((a) => a.pathname === ${JSON.stringify(path)}).click()`);
      await waitFor(`location.pathname === ${JSON.stringify(path)} && !!document.querySelector('.gs-over .gs-sides')`, path);
      await layout(path);
      await follow('All comparisons');
      await waitFor("!document.querySelector('.gs-over')");
      await sleep(250);
    }
    check(true, `all ${TOPICS} topics and ${COMPARISONS} comparisons open`);
  });
});
