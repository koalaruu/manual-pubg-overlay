import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ArchivedEvent } from '../shared/types.ts';
import { defaultSnapshot, type Snapshot } from './engine.ts';

export function loadSnapshot(dir: string): Snapshot {
  const file = join(dir, 'state.json');
  if (!existsSync(file)) return defaultSnapshot();
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as Partial<Snapshot>;
    if (!Array.isArray(saved.roster) || !Array.isArray(saved.rounds)) throw new Error('isi tidak lengkap');
    const defaults = defaultSnapshot();
    return {
      ...defaults,
      ...saved,
      event: { ...defaults.event, ...saved.event },
      // Files from the first version have no names or times in their rounds.
      rounds: saved.rounds.map((round) => ({
        matchId: round.matchId,
        endedAt: round.endedAt ?? null,
        teams: round.teams.map(({ teamNo, name, placement, kills }) => ({
          teamNo,
          name: name ?? saved.roster!.find((t) => t.teamNo === teamNo)?.name ?? `TEAM ${teamNo}`,
          placement,
          kills,
        })),
      })),
    };
  } catch (error) {
    const backup = join(dir, `state.rusak-${Date.now()}.json`);
    renameSync(file, backup);
    console.error(`Data tidak bisa dibaca (${String(error)}). Disimpan di ${backup}, mulai dari awal.`);
    return defaultSnapshot();
  }
}

export function saveSnapshot(dir: string, snapshot: Snapshot): void {
  writeJson(dir, 'state.json', snapshot);
}

/** Past events, newest first. An unreadable file is an error, never an empty list. */
export function loadHistory(dir: string): ArchivedEvent[] {
  const file = join(dir, 'history.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as ArchivedEvent[]) : [];
}

export function saveHistory(dir: string, history: ArchivedEvent[]): void {
  writeJson(dir, 'history.json', history);
}

/** Writes to a temporary file first, so a crash cannot leave half a file. */
function writeJson(dir: string, name: string, data: unknown): void {
  mkdirSync(dir, { recursive: true });
  const temp = join(dir, `${name}.tmp`);
  writeFileSync(temp, JSON.stringify(data, null, 2));
  renameSync(temp, join(dir, name));
}
