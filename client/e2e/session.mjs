/* Answering the steps of a session in the browser, shared by the tests of English Coach and of Grammar Studio. */
import { sleep } from './browser.mjs';

/** A field of an exercise, whether it comes from the database or from the device. */
export const get = (content, name) => content[name] ?? content[name[0].toUpperCase() + name.slice(1)];

/** @param {object} browser from openBrowser @param {(where: string) => Promise<void>} layout */
export function createAnswer({ evaluate, waitFor, button, click, type, press, shot }, layout) {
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
  return answer;
}
