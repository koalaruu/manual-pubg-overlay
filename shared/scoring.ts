import type { Scoring, Team } from './types.ts';

export const DEFAULT_SCORING: Scoring = { perKill: 1, placement: [10, 6, 5, 4, 3, 2, 1, 1] };

export function points(scoring: Scoring, placement: number | null, kills: number) {
  const placementPoints = placement === null ? 0 : (scoring.placement[placement - 1] ?? 0);
  return { placementPoints, totalPoints: placementPoints + kills * scoring.perKill };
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
