import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { handleRequest } from '../dist/server/server.js';

const origin = 'http://localhost:3000';
const url = origin + '/export?month=2026-11';
const ask = (cookie, method = 'POST') =>
  handleRequest(new Request(url, { method, headers: { origin, cookie } }));

async function visit() {
  const page = await handleRequest(new Request(origin));
  await page.text();
  return page.headers.get('set-cookie').split(';')[0];
}

test('one request survives a lost reply and a separate worker process', async (t) => {
  // Exercise the production handler without a listener or the developer's DB.
  const root = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), 'solid-export-'));
  t.after(() => {
    process.chdir(root);
    rmSync(dir, { recursive: true, force: true });
  });
  const cwd = join(dir, 'first-export');
  mkdirSync(cwd);
  copyFileSync('first-export/worker.mjs', join(cwd, 'worker.mjs'));
  process.chdir(dir);
  const work = () =>
    JSON.parse(
      execFileSync(process.execPath, ['worker.mjs', 'work-next'], {
        cwd,
        encoding: 'utf8',
      }),
    );

  const owner = await visit();
  await ask(owner); // Discard the first response.
  assert.equal((await ask(owner)).status, 202);
  assert.equal((await ask(owner, 'GET')).status, 202);
  assert.equal(work().status, 'succeeded');
  assert.deepEqual(await (await ask(owner)).json(), { rows: 100000 });
  assert.equal(work().status, 'idle');
  assert.equal((await ask(await visit(), 'GET')).status, 404);
  // The export still exists while the worker is unavailable.
  renameSync('first-export/worker.mjs', 'first-export/paused.mjs');
  const unavailable = await ask(owner, 'GET');
  assert.equal(unavailable.status, 503);
  assert.equal(
    await unavailable.text(),
    'Could not read the export. Retry this download.',
  );
  renameSync('first-export/paused.mjs', 'first-export/worker.mjs');

  const csv = await ask(owner, 'GET');
  assert.equal(csv.status, 200);
  const lines = (await csv.text()).trimEnd().split('\n');
  assert.equal(lines.length, 100001);
  assert.equal(lines[0], 'account,month,row,total_cents');
  assert.equal(lines[1], 'alice,2026-11,0,0');
});
