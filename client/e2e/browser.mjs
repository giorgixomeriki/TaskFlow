/*
 * A small driver for the installed Chrome over its DevTools protocol, so the
 * browser tests need no dependencies.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** @param {{base: string, sizes: Record<string, [number, number, boolean]>, shots?: string}} options sizes are [width, height, isTouch]; `shots` is a folder for screenshots */
export async function openBrowser({ base, sizes, shots }) {
  const profile = mkdtempSync(join(tmpdir(), 'taskflow-e2e-'));
  const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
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
  const button = (text) => `[...document.querySelectorAll('button')].find((b) => !b.disabled && !b.closest('[inert]') && (b.innerText.trim().startsWith(${JSON.stringify(text)}) || b.getAttribute('aria-label') === ${JSON.stringify(text)}))`;
  const click = async (text) => { await waitFor(`!!${button(text)}`, `button “${text}”`); await evaluate(`${button(text)}.click()`); };
  const type = (selector, value) => evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  const press = async (key) => {
    const codes = { Enter: 13, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
    const event = { key, code: key, windowsVirtualKeyCode: codes[key] ?? key.toUpperCase().charCodeAt(0), text: key === 'Enter' ? '\r' : key.length === 1 ? key : undefined };
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  };
  const open = async (path) => { await send('Page.navigate', { url: base + path }); await waitFor('document.readyState === "complete"'); };

  let size = '';
  const resize = async (name) => {
    size = name;
    const [width, height, mobile] = sizes[name];
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  };
  const shot = async (name) => {
    if (!shots) return;
    const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(join(shots, `${size}-${name}.png`), Buffer.from(data, 'base64'));
  };

  const close = async () => {
    const gone = new Promise((r) => { chrome.once('exit', r); });
    send('Browser.close').catch(() => {});
    await gone;
    for (let i = 0; i < 20; i += 1) { // Chrome's helper processes may still be writing for a moment
      try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(200); }
    }
  };
  return { send, evaluate, waitFor, button, click, type, press, open, resize, shot, close, consoleErrors, currentSize: () => size };
}
