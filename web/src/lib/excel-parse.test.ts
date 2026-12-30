import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Round } from '../../../shared/types.ts';
import { ImportError, parseRounds, parseTeams, sheetName } from './excel-parse.ts';

const roster = [
  { teamNo: 1, name: 'ALFA', logoUrl: '/logos/a.png' },
  { teamNo: 2, name: 'BETA', logoUrl: null },
];
const sheet = (name: string, ...data: unknown[][]) => ({ sheet: name, data });
const fails = (run: () => unknown, message: RegExp) =>
  assert.throws(run, (e) => e instanceof ImportError && message.test(e.message));

test('reads teams below a title, with text slots, and keeps logos by name', () => {
  const teams = parseTeams([sheet('Tim', ['DAFTAR'], [], ['Slot', 'Nama Tim'], ['5', 'Alfa'], [3, 21], [null, null])], roster);
  assert.deepEqual(teams, [
    { teamNo: 3, name: '21', logoUrl: null },
    { teamNo: 5, name: 'Alfa', logoUrl: '/logos/a.png' },
  ]);
});

test('numbers teams in order when there is no slot column', () => {
  assert.deepEqual(parseTeams([sheet('x', ['Team'], ['A'], ['B'])], []).map((t) => t.teamNo), [1, 2]);
});

test('reports bad team rows with their line', () => {
  fails(() => parseTeams([sheet('x', ['Slot', 'Tim'], [1, 'A'], [1, 'B'], [99, 'C'])], []), /Baris 3: slot 1.*\nBaris 4/);
  fails(() => parseTeams([sheet('x', ['apa'], ['A'])], []), /Nama Tim/);
});

const header = ['Slot', 'Tim', 'Tempat', 'Kill'];

test('reads rounds, skips the standings sheet and spots replacements', () => {
  const old = { matchId: 'ROUND 1', endedAt: 1, teams: roster.map((t) => ({ ...t, placement: t.teamNo, kills: 0, placementPoints: 0, totalPoints: 0 })) } satisfies Round;
  const rounds = parseRounds([
    sheet('Klasemen', ['Rank', 'Slot', 'Tim', 'WWCD', 'Kill'], [1, 1, 'ALFA', 1, 3]),
    sheet('ROUND 1', header, [1, 'ALFA', 2, 3], [2, 'BETA', 1, 0]),
    sheet('ROUND 2', ['Tim', 'Rank', 'Kills'], ['beta', 1, 4], ['alfa', 2, 0]),
  ], roster, [old]);
  assert.deepEqual(rounds.map((r) => [r.matchId, r.replaces]), [['ROUND 1', true], ['ROUND 2', false]]);
  assert.deepEqual(rounds[1]!.teams[0], { teamNo: 2, placement: 1, kills: 4 });
});

test('refuses results that do not add up', () => {
  const parse = (...rows: unknown[][]) => () => parseRounds([sheet('R', header, ...rows)], roster, []);
  fails(parse([1, 'ALFA', 1, 0], [2, 'BETA', 1, 0]), /tidak boleh ada yang sama/);
  fails(parse([1, 'ALFA', 1, 0]), /belum ada hasil untuk BETA/);
  fails(parse([2, 'ALFA', 1, 0], [1, 'BETA', 2, 0]), /tidak cocok/);
  fails(parse([1, 'ALFA', null, 0], [2, 'BETA', 1, 'x']), /Tempat harus.*\n.*Kill harus/);
});

test('sheet names fit the rules of Excel', () => {
  assert.equal(sheetName('Final: A/B?'), 'Final- A-B-');
  assert.equal(sheetName('x'.repeat(40)).length, 31);
});
