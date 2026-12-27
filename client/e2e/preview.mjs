/* The production build behind a web server that a test can stop. Only this build has the service worker. */
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sleep } from './browser.mjs';

const OFFSET = Number(process.env.DEMO_PORTS ?? 10);

export async function buildAndServe() {
  const PORT = String(5184 + OFFSET);
  const root = new URL('..', import.meta.url).pathname.replaceAll('%20', ' ').replaceAll("%27", "'");
  const folder = mkdtempSync(join(tmpdir(), 'taskflow-offline-'));
  const dist = join(folder, 'dist');
  const files = join(folder, 'files');
  const vite = join(root, 'node_modules/vite/bin/vite.js');
  execFileSync(process.execPath, [vite, 'build', '--outDir', dist, '--logLevel', 'error'], { cwd: root });

  let server = null;
  const isUp = () => fetch(`http://localhost:${PORT}/`).then(() => true, () => false);
  async function startServer() {
    if (await isUp()) throw new Error(`Port ${PORT} is taken by another program, so this test can’t stop and start its own server there.`);
    server = spawn(process.execPath, [vite, 'preview', '--outDir', dist, '--port', PORT, '--strictPort'], { cwd: root, stdio: 'ignore', env: { ...process.env, ENGLISH_API_URL: `http://localhost:${5180 + OFFSET}`, TASKFLOW_API_URL: `http://localhost:${5101 + OFFSET}` } });
    for (let i = 0; i < 100 && !(await isUp()); i += 1) await sleep(100);
  }
  async function stopServer() { const gone = new Promise((r) => { server.once('exit', r); }); server.kill(); await gone; }
  process.on('exit', () => { server?.kill(); rmSync(folder, { recursive: true, force: true }); });
  return { PORT, isUp, startServer, stopServer, files };
}
