import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ROUNDS } from '../shared/types.ts';
import { defaultSnapshot, Engine, RuleError, type Snapshot } from './engine.ts';

function engineWith(count: number, onChange?: (s: Snapshot) => void) {
  const snapshot = defaultSnapshot();
  snapshot.roster = snapshot.roster.slice(0, count);
  return new Engine(snapshot, onChange);
}
const team = (engine: Engine, no: number) => engine.getState().match.teams.find((t) => t.teamNo === no)!;
const total = (engine: Engine, no: number) => engine.getState().standings.find((t) => t.teamNo === no)!;

test('placement follows the wipe order and the survivor gets the WWCD', () => {
  const e = engineWith(3);
  e.startMatch();
  e.updateTeam({ teamNo: 2, aliveCount: 0 });
  e.updateTeam({ teamNo: 1, kills: 9 });
  assert.equal(team(e, 2).placement, 3);
  assert.equal(team(e, 1).placement, null);
  e.updateTeam({ teamNo: 1, aliveCount: 0 });
  e.endMatch();
  assert.equal(team(e, 1).placement, 2);
  assert.equal(team(e, 1).totalPoints, 15);
  assert.equal(team(e, 3).placement, 1);
  assert.equal(team(e, 3).totalPoints, 10);
  // Most points and last team standing are different things.
  assert.equal(team(e, 1).rank, 1);
  assert.equal(team(e, 3).wwcd, 1);
});

test('reviving a team undoes its wipe', () => {
  const e = engineWith(3);
  e.startMatch();
  e.updateTeam({ teamNo: 1, aliveCount: 0 });
  e.updateTeam({ teamNo: 2, aliveCount: 0 });
  e.updateTeam({ teamNo: 1, aliveCount: 2 });
  assert.equal(team(e, 1).placement, null);
  assert.equal(team(e, 2).placement, 3);
});

test('kills never go below zero', () => {
  const e = engineWith(2);
  e.startMatch();
  e.updateTeam({ teamNo: 1, deltaKills: -1 });
  assert.equal(team(e, 1).kills, 0);
});

test('totals add up over rounds without counting the ended match twice', () => {
  const e = engineWith(2);
  e.startMatch();
  e.updateTeam({ teamNo: 2, aliveCount: 0, kills: 1 });
  e.endMatch();
  assert.equal(total(e, 1).totalPoints, 10);
  assert.equal(total(e, 2).totalPoints, 7);
  e.updateTeam({ teamNo: 2, kills: 3 });
  assert.equal(e.getState().rounds.length, 1);
  assert.equal(total(e, 2).totalPoints, 9);
  e.startMatch();
  e.updateTeam({ teamNo: 1, kills: 4 });
  assert.equal(total(e, 1).totalPoints, 14);
  assert.equal(team(e, 1).totalPoints, 4);
  assert.equal(total(e, 1).wwcd, 1);
});

test('reset keeps a finished round, deleting it does not bring it back', () => {
  const e = engineWith(2);
  e.startMatch();
  e.endMatch();
  e.resetMatch();
  assert.equal(e.getState().rounds.length, 1);
  e.startMatch();
  e.endMatch();
  e.deleteRound(1);
  assert.equal(e.getState().match.phase, 'idle');
  e.setOverlay('top4', true);
  assert.equal(e.getState().rounds.length, 1);
});

test('round names stay unique after a round is deleted', () => {
  const e = engineWith(2);
  for (let i = 0; i < 2; i += 1) { e.startMatch(); e.endMatch(); }
  e.deleteRound(0);
  e.startMatch();
  e.endMatch();
  assert.deepEqual(e.getState().rounds.map((r) => r.matchId), ['ROUND 2', 'ROUND 2 (2)']);
});

test('refuses actions that would corrupt a match', () => {
  const e = engineWith(3);
  assert.throws(() => e.updateTeam({ teamNo: 1, kills: 1 }), RuleError);
  assert.throws(() => e.endMatch(), RuleError);
  e.startMatch();
  assert.throws(() => e.startMatch(), RuleError);
  assert.throws(() => e.updateTeam({ teamNo: 9, kills: 1 }), RuleError);
  assert.throws(() => e.setRoster([{ teamNo: 1, name: 'A', logoUrl: null }]), RuleError);
  const renamed = [1, 2, 3].map((teamNo) => ({ teamNo, name: `X${teamNo}`, logoUrl: null }));
  e.setRoster(renamed);
  assert.equal(team(e, 1).name, 'X1');
});

test('stops at the round limit', () => {
  const e = engineWith(2);
  for (let i = 0; i < MAX_ROUNDS; i += 1) { e.startMatch(); e.endMatch(); }
  assert.throws(() => e.startMatch(), RuleError);
  e.newEvent();
  e.startMatch();
  assert.equal(e.getState().match.phase, 'live');
});
