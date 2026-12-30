import { MAX_TEAMS, type Round, type RosterTeam } from '../../../shared/types.ts';

export type Row = readonly unknown[];
export interface Sheet {
  sheet: string;
  data: readonly Row[];
}

export interface ImportedRound {
  matchId: string;
  /** True when a round with this name exists and will be overwritten. */
  replaces: boolean;
  teams: { teamNo: number; placement: number; kills: number }[];
}

/** What is wrong with a file, one line per problem, to show to the user. */
export class ImportError extends Error {
  constructor(problems: string[]) {
    const more = problems.length > 5 ? [`...dan ${problems.length - 5} masalah lain.`] : [];
    super([...problems.slice(0, 5), ...more].join('\n'));
  }
}

const HEADERS = {
  slot: ['slot', 'no', 'nomor', 'noslot', 'nomorslot', 'teamno'],
  name: ['tim', 'namatim', 'nama', 'team', 'teamname', 'namateam'],
  placement: ['tempat', 'peringkat', 'placement', 'posisi', 'rank'],
  kills: ['kill', 'kills', 'elim', 'elims', 'eliminasi'],
  wwcd: ['wwcd'],
};
type Column = keyof typeof HEADERS;

const normalize = (value: unknown) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const text = (value: unknown) => String(value ?? '').trim();

/** Finds the header row near the top, so a title above the table is fine. */
function readTable({ data }: Sheet) {
  for (const [index, row] of data.slice(0, 10).entries()) {
    const columns: Partial<Record<Column, number>> = {};
    row.forEach((cell, i) => {
      const column = (Object.keys(HEADERS) as Column[]).find((c) => HEADERS[c].includes(normalize(cell)));
      if (column) columns[column] ??= i;
    });
    if (columns.name === undefined) continue;
    const rows = data
      .slice(index + 1)
      .map((cells, i) => ({
        line: index + i + 2,
        get: (column: Column) => (columns[column] === undefined ? undefined : cells[columns[column]]),
      }))
      .filter((r) => text(r.get('name')) !== '');
    return { columns, rows };
  }
  return null;
}

/** A whole number, also when the cell holds it as text. */
function whole(value: unknown): number | null {
  const number = typeof value === 'number' ? value : text(value) === '' ? NaN : Number(text(value));
  return Number.isInteger(number) && number >= 0 ? number : null;
}

export function parseTeams(sheets: Sheet[], current: RosterTeam[]): RosterTeam[] {
  const table = sheets.map(readTable).find((t) => t !== null && t.rows.length > 0);
  if (!table) throw new ImportError(['Kolom "Nama Tim" tidak ditemukan. Unduh templatenya untuk contoh.']);

  const problems: string[] = [];
  const logos = new Map(current.map((t) => [normalize(t.name), t.logoUrl]));
  const used = new Set<number>();
  const teams = table.rows.map((row, index) => {
    const teamNo = table.columns.slot === undefined ? index + 1 : whole(row.get('slot'));
    const name = text(row.get('name'));
    if (teamNo === null || teamNo < 1 || teamNo > MAX_TEAMS) {
      problems.push(`Baris ${row.line}: slot harus angka 1 sampai ${MAX_TEAMS}.`);
    } else if (used.has(teamNo)) problems.push(`Baris ${row.line}: slot ${teamNo} dipakai dua kali.`);
    else used.add(teamNo);
    if (name.length > 24) problems.push(`Baris ${row.line}: nama "${name}" lebih dari 24 huruf.`);
    return { teamNo: teamNo ?? 0, name, logoUrl: logos.get(normalize(name)) ?? null };
  });
  if (problems.length > 0) throw new ImportError(problems);
  return teams.sort((a, b) => a.teamNo - b.teamNo);
}

/** Reads every sheet with placement and kills as one round. Sheets with totals are skipped. */
export function parseRounds(sheets: Sheet[], roster: RosterTeam[], rounds: Round[]): ImportedRound[] {
  const problems: string[] = [];
  const result: ImportedRound[] = [];
  for (const sheet of sheets) {
    const table = readTable(sheet);
    if (!table || table.columns.wwcd !== undefined) continue;
    if (table.columns.placement === undefined || table.columns.kills === undefined) continue;

    const existing = rounds.find((r) => sheetName(r.matchId) === sheetName(sheet.sheet));
    const known: { teamNo: number; name: string }[] = existing?.teams ?? roster;
    const where = (line: number) => `${sheet.sheet}, baris ${line}`;
    const before = problems.length;
    const teams = table.rows.map((row) => {
      const name = text(row.get('name'));
      const slot = table.columns.slot === undefined ? null : whole(row.get('slot'));
      const named = known.filter((t) => normalize(t.name) === normalize(name));
      const team = slot === null ? (named.length === 1 ? named[0] : undefined) : named.find((t) => t.teamNo === slot);
      if (!team) {
        problems.push(`${where(row.line)}: tim "${name}"${slot === null ? '' : ` di slot ${slot}`} tidak cocok dengan daftar tim.`);
      }
      const placement = whole(row.get('placement'));
      const kills = whole(row.get('kills'));
      if (placement === null || placement < 1) problems.push(`${where(row.line)}: Tempat harus diisi angka.`);
      if (kills === null) problems.push(`${where(row.line)}: Kill harus diisi angka.`);
      return { teamNo: team?.teamNo ?? 0, placement: placement ?? 0, kills: kills ?? 0 };
    });
    if (problems.length === before) {
      const missing = known.filter((t) => !teams.some((r) => r.teamNo === t.teamNo));
      if (missing.length > 0) problems.push(`${sheet.sheet}: belum ada hasil untuk ${missing.map((t) => t.name).join(', ')}.`);
      else if (new Set(teams.map((t) => t.teamNo)).size !== teams.length) problems.push(`${sheet.sheet}: ada tim yang muncul dua kali.`);
      else if (new Set(teams.map((t) => t.placement)).size !== teams.length || teams.some((t) => t.placement > teams.length)) {
        problems.push(`${sheet.sheet}: Tempat harus 1 sampai ${teams.length}, tidak boleh ada yang sama.`);
      }
    }
    result.push({ matchId: existing?.matchId ?? sheet.sheet.trim(), replaces: existing !== undefined, teams });
  }
  if (problems.length > 0) throw new ImportError(problems);
  if (result.length === 0) {
    throw new ImportError(['Tidak ada sheet dengan kolom Tim, Tempat, dan Kill. Unduh templatenya untuk contoh.']);
  }
  return result;
}

/** Excel allows 31 characters in a sheet name and not all symbols. */
export function sheetName(name: string): string {
  return name.replace(/[[\]:*?/\\]/g, '-').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Sheet';
}
