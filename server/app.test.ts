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

test('a new event moves the finished one to history', async (t) => {
  const app = await openApp(t, tempDir());
  const call = (method: 'POST' | 'GET' | 'DELETE', url: string) => app.inject({ method, url });
  await call('POST', '/api/match/start');
  assert.equal((await call('POST', '/api/event/new')).statusCode, 409);
  await call('POST', '/api/match/end');
  const next = (await call('POST', '/api/event/new')).json<AppState>();
  assert.equal(next.rounds.length, 0);
  const history = (await call('GET', '/api/history')).json();
  assert.equal(history.length, 1);
  assert.equal(history[0].standings[0].totalPoints, 10);
  // Nothing was played, so nothing is added.
  await call('POST', '/api/event/new');
  assert.equal((await call('GET', '/api/history')).json().length, 1);
  assert.deepEqual((await call('DELETE', `/api/history/${history[0].id}`)).json(), []);
});

test('reads a file from the first version', async (t) => {
  const dataDir = tempDir();
  writeFileSync(join(dataDir, 'state.json'), JSON.stringify({
    event: { title: 'LAMA', organizer: '', tagline: '', leaderboardPoints: 'match' },
    roster: [{ teamNo: 1, name: 'A', logoUrl: null }, { teamNo: 2, name: 'B', logoUrl: null }],
    rounds: [{ matchId: 'ROUND 1', teams: [
      { teamNo: 1, placement: 1, kills: 2, placementPoints: 10, totalPoints: 12 },
      { teamNo: 2, placement: 2, kills: 0, placementPoints: 6, totalPoints: 6 },
    ] }],
  }));
  const app = await openApp(t, dataDir);
  const state = (await app.inject('/api/state')).json<AppState>();
  assert.equal(state.rounds[0]!.teams[0]!.name, 'A');
  assert.equal(state.standings[0]!.totalPoints, 12);
});

test('a scene changes several overlays at once and leaves the rest', async (t) => {
  const app = await openApp(t, tempDir());
  const put = (payload: object) => app.inject({ method: 'PUT', url: '/api/overlays', payload });
  const { overlays } = (await put({ leaderboard: false, wwcd: true })).json<AppState>();
  assert.deepEqual([overlays.leaderboard, overlays.wwcd, overlays.elimination], [false, true, true]);
  assert.equal((await put({ nope: true })).statusCode, 400);
});
