import type { Round, Team } from '../../../shared/types.ts';

type Cell = string | number;

/** Semicolons and a byte order mark, so Excel with Indonesian settings opens it in columns. */
function download(filename: string, rows: Cell[][]): void {
  const text = rows.map((row) => row.map(quote).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename.replace(/[^\w-]+/g, '-')}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function quote(cell: Cell): string {
  if (typeof cell === 'number') return String(cell);
  // Excel would run a team name such as "=A1" as a formula.
  const safe = /^[=+\-@]/.test(cell) ? `'${cell}` : cell;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function downloadRound(title: string, round: Round): void {
  download(`${title}-${round.matchId}`, [
    ['Tempat', 'Slot', 'Tim', 'Kill', 'Poin tempat', 'Total'],
    ...round.teams.map((t) => [t.placement, t.teamNo, t.name, t.kills, t.placementPoints, t.totalPoints]),
  ]);
}

export function downloadEvent(title: string, rounds: Round[], standings: Team[]): void {
  download(`${title}-klasemen`, [
    ['Rank', 'Slot', 'Tim', 'WWCD', 'Kill', 'Poin tempat', ...rounds.map((r) => r.matchId), 'Total'],
    ...standings.map((t) => [
      t.rank, t.teamNo, t.name, t.wwcd, t.kills, t.placementPoints,
      ...rounds.map((r) => r.teams.find((x) => x.teamNo === t.teamNo)?.totalPoints ?? 0),
      t.totalPoints,
    ]),
  ]);
}
