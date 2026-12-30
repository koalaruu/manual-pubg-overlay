import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test, type TestContext } from 'node:test';
import type { AppState } from '../shared/types.ts';
import { buildApp } from './app.ts';

const dirs: string[] = [];
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'mpo-'));
  dirs.push(dir);
  return dir;
}
/** Closes the app even when an assertion fails, so the test run cannot hang. */
async function openApp(t: TestContext, dataDir: string) {
  const app = await buildApp({ dataDir, webDir: join(dataDir, 'none') });
  t.after(() => app.close());
  return app;
}
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

test('a match in progress survives a restart', async (t) => {
  const dataDir = tempDir();
  const first = await openApp(t, dataDir);
  assert.equal((await first.inject({ method: 'POST', url: '/api/match/start' })).statusCode, 200);
  const update = await first.inject({
    method: 'POST', url: '/api/match/team', payload: { teamNo: 3, deltaKills: 5, aliveCount: 2 },
  });
  assert.equal(update.statusCode, 200);
  await first.close();

  const second = await openApp(t, dataDir);
  const state = (await second.inject('/api/state')).json<AppState>();
  await second.close();
  assert.equal(state.match.phase, 'live');
  const team = state.match.teams.find((t) => t.teamNo === 3)!;
  assert.deepEqual([team.kills, team.aliveCount], [5, 2]);
});

test('a damaged data file is kept aside, not overwritten', async (t) => {
  const dataDir = tempDir();
  writeFileSync(join(dataDir, 'state.json'), '{"roster": [');
  const app = await openApp(t, dataDir);
  assert.equal((await app.inject('/api/state')).statusCode, 200);
  await app.close();
  assert.ok(readdirSync(dataDir).some((name) => name.startsWith('state.rusak-')));
});

test('rejects bad input, rule breaks and other sites', async (t) => {
  const dataDir = tempDir();
  const app = await openApp(t, dataDir);
  const post = (url: string, payload?: object, headers = {}) =>
    app.inject({ method: 'POST', url, payload, headers });
  assert.equal((await post('/api/match/team', { teamNo: 99 })).statusCode, 400);
  assert.equal((await post('/api/match/end')).statusCode, 409);
  assert.equal((await post('/api/match/start', undefined, { origin: 'https://evil.example' })).statusCode, 403);
  assert.equal((await post('/api/match/start', undefined, { origin: 'http://localhost:4500', host: 'localhost:4500' })).statusCode, 200);
  await app.close();
});

test('uploads a logo and serves it', async (t) => {
  const dataDir = tempDir();
  const app = await openApp(t, dataDir);
  const put = await app.inject({
    method: 'PUT', url: '/api/logos/2', payload: { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
  });
  assert.equal(put.statusCode, 200);
  assert.equal((await app.inject(put.json().logoUrl)).statusCode, 200);
  await app.close();
});
