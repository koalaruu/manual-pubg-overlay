import type { RosterTeam, Round, Team } from '../../../shared/types.ts';
import { ImportError, sheetName, type Sheet } from './excel-parse.ts';

type Cell = string | number | null;
interface Table {
  name: string;
  widths: number[];
  header: string[];
  rows: Cell[][];
}

/** The library loads on first use, the overlays never need it. */
async function save(filename: string, tables: Table[]): Promise<void> {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const taken = new Set<string>();
  const sheets = tables.map(({ name, widths, header, rows }) => {
    let sheet = sheetName(name);
    for (let n = 2; taken.has(sheet.toLowerCase()); n += 1) sheet = `${sheetName(name).slice(0, 26)} (${n})`;
    taken.add(sheet.toLowerCase());
    return {
      sheet,
      columns: widths.map((width) => ({ width })),
      stickyRowsCount: 1,
      data: [
        header.map((value) => ({ value, type: String, fontWeight: 'bold' as const, backgroundColor: '#F5C553' })),
        // The type is set so that a team called "=A1" stays text.
        ...rows.map((row) =>
          row.map((value) =>
            value === null ? null : typeof value === 'number' ? { value, type: Number } : { value, type: String },
          ),
        ),
      ],
    };
  });
  await writeExcelFile(sheets).toFile(`${filename.replace(/[^\p{L}\p{N}_-]+/gu, '-')}.xlsx`);
}

export async function readExcel(file: File): Promise<Sheet[]> {
  if (!/\.xlsx$/i.test(file.name)) {
    throw new ImportError(['File harus berformat .xlsx. Di Excel atau Google Sheets, simpan sebagai "Excel Workbook (.xlsx)".']);
  }
  const { default: readExcelFile } = await import('read-excel-file/browser');
  try {
    return await readExcelFile(file);
  } catch (error) {
    console.error(error);
    throw new ImportError(['File ini tidak bisa dibaca sebagai Excel. Mungkin rusak atau dikunci password.']);
  }
}

const roundTable = (round: Round): Table => ({
  name: round.matchId,
  widths: [8, 28, 10, 8, 14, 10],
  header: ['Slot', 'Tim', 'Tempat', 'Kill', 'Poin tempat', 'Total'],
  rows: round.teams.map((t) => [t.teamNo, t.name, t.placement, t.kills, t.placementPoints, t.totalPoints]),
});

/** Standings plus one sheet per round. The round sheets can be edited and imported again. */
export function exportEvent(title: string, rounds: Round[], standings: Team[]): Promise<void> {
  return save(title, [
    {
      name: 'Klasemen',
      widths: [8, 8, 28, 8, 8, 14, ...rounds.map(() => 14), 10],
      header: ['Rank', 'Slot', 'Tim', 'WWCD', 'Kill', 'Poin tempat', ...rounds.map((r) => r.matchId), 'Total'],
      rows: standings.map((t) => [
        t.rank, t.teamNo, t.name, t.wwcd, t.kills, t.placementPoints,
        ...rounds.map((r) => r.teams.find((x) => x.teamNo === t.teamNo)?.totalPoints ?? null),
        t.totalPoints,
      ]),
    },
    ...rounds.map(roundTable),
  ]);
}

export function exportRound(title: string, round: Round): Promise<void> {
  return save(`${title}-${round.matchId}`, [roundTable(round)]);
}

export function exportTeams(title: string, teams: RosterTeam[]): Promise<void> {
  return save(`${title}-daftar-tim`, [
    { name: 'Tim', widths: [8, 28], header: ['Slot', 'Nama Tim'], rows: teams.map((t) => [t.teamNo, t.name]) },
  ]);
}

/** The team list with empty placement and kill columns to fill in. */
export function exportRoundTemplate(name: string, teams: RosterTeam[]): Promise<void> {
  return save(`template-${name}`, [
    {
      name,
      widths: [8, 28, 10, 8],
      header: ['Slot', 'Tim', 'Tempat', 'Kill'],
      rows: teams.map((t) => [t.teamNo, t.name, null, null]),
    },
  ]);
}
