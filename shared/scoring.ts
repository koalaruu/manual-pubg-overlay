import type { Team } from './types.ts';

const PLACEMENT_POINTS = [10, 6, 5, 4, 3, 2, 1, 1];

export function placementPoints(placement: number | null): number {
  return placement === null ? 0 : (PLACEMENT_POINTS[placement - 1] ?? 0);
}

/** Sorts by points, then WWCDs, placement points and kills, and fills in `rank`. */
export function rankTeams(teams: Omit<Team, 'rank'>[]): Team[] {
  return [...teams]
    .sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.wwcd - a.wwcd ||
        b.placementPoints - a.placementPoints ||
        b.kills - a.kills ||
        a.teamNo - b.teamNo,
    )
    .map((team, index) => ({ ...team, rank: index + 1 }));
}
