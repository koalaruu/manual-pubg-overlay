export const MAX_TEAMS = 25;
export const SQUAD_SIZE = 4;
export const MAX_ROUNDS = 6;

export type MatchPhase = 'idle' | 'live' | 'ended';

export interface RosterTeam {
  teamNo: number;
  name: string;
  logoUrl: string | null;
}

/** One team's result in the current match, or its total over the whole event. */
export interface Team extends RosterTeam {
  aliveCount: number;
  isEliminated: boolean;
  kills: number;
  /** 1 = last team standing. Null until the team is wiped or the match ends. */
  placement: number | null;
  placementPoints: number;
  totalPoints: number;
  /** Position by points. Not the same as placement. */
  rank: number;
  wwcd: number;
}

export interface MatchState {
  matchId: string | null;
  phase: MatchPhase;
  teams: Team[];
}

export interface RoundResult {
  teamNo: number;
  placement: number;
  kills: number;
  placementPoints: number;
  totalPoints: number;
}

export interface Round {
  matchId: string;
  teams: RoundResult[];
}

export const OVERLAY_IDS = ['leaderboard', 'top4', 'postgame', 'recap', 'wwcd', 'elimination'] as const;
export type OverlayId = (typeof OVERLAY_IDS)[number];

export interface EventSettings {
  title: string;
  organizer: string;
  tagline: string;
  /** Which points the leaderboard shows: this match only, or the event so far. */
  leaderboardPoints: 'match' | 'overall';
}

export interface AppState {
  event: EventSettings;
  match: MatchState;
  rounds: Round[];
  /** Event totals: finished rounds plus the match in progress. */
  standings: Team[];
  overlays: Record<OverlayId, boolean>;
}
