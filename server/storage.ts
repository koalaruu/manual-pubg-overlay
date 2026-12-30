import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultSnapshot, type Snapshot } from './engine.ts';

export function loadSnapshot(dir: string): Snapshot {
  const file = join(dir, 'state.json');
  if (!existsSync(file)) return defaultSnapshot();
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as Partial<Snapshot>;
    if (!Array.isArray(saved.roster) || !Array.isArray(saved.rounds)) throw new Error('isi tidak lengkap');
    return { ...defaultSnapshot(), ...saved };
  } catch (error) {
    const backup = join(dir, `state.rusak-${Date.now()}.json`);
    renameSync(file, backup);
    console.error(`Data tidak bisa dibaca (${String(error)}). Disimpan di ${backup}, mulai dari awal.`);
    return defaultSnapshot();
  }
}

/** Writes to a temporary file first, so a crash cannot leave half a file. */
export function saveSnapshot(dir: string, snapshot: Snapshot): void {
  mkdirSync(dir, { recursive: true });
  const temp = join(dir, 'state.tmp.json');
  writeFileSync(temp, JSON.stringify(snapshot, null, 2));
  renameSync(temp, join(dir, 'state.json'));
}
