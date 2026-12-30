import { DEFAULT_SCORING, points, rankTeams } from '../shared/scoring.ts';
import {
  MAX_ROUNDS,
  SQUAD_SIZE,
  type AppState,
  type ArchivedEvent,
  type EventSettings,
  type MatchPhase,
  type MatchState,
  type OverlayId,
  type RawResult,
  type RosterTeam,
  type Round,
  type Team,
} from '../shared/types.ts';

/** Everything that is written to disk. All other state is derived from it. */
export interface Snapshot {
  event: EventSettings;
  roster: RosterTeam[];
  matchId: string | null;
  phase: MatchPhase;
  scores: Record<number, { aliveCount: number; kills: number }>;
  /** Team numbers in the order they were wiped, first one out first. */
  wipeOrder: number[];
  rounds: Round<RawResult>[];
  overlays: Record<OverlayId, boolean>;
}

export interface TeamUpdate {
  teamNo: number;
  kills?: number;
  deltaKills?: number;
  aliveCount?: number;
}

const MAX_UNDO = 100;

/** A request that makes sense but is not allowed in the current state. */
export class RuleError extends Error {}

type ResultInput = Omit<RawResult, 'name'>;

/** Every team once, and places 1 to the number of teams without gaps. */
function checkResults(results: ResultInput[], teams: { teamNo: number }[]): void {
  const teamNos = new Set(results.map((r) => r.teamNo));
  if (results.length !== teams.length || !teams.every((t) => teamNos.has(t.teamNo))) {
    throw new RuleError('Daftar tim tidak sama dengan ronde ini.');
  }
  const places = new Set(results.map((r) => r.placement));
  if (places.size !== results.length || Math.max(...places) !== results.length) {
    throw new RuleError(`Tempat harus 1 sampai ${results.length}, tidak boleh ada yang sama.`);
  }
}

export function defaultSnapshot(): Snapshot {
  return {
    event: {
      title: 'PUBG MOBILE TOURNAMENT',
      organizer: '',
      tagline: '',
      leaderboardPoints: 'match',
      scoring: DEFAULT_SCORING,
    },
    roster: Array.from({ length: 16 }, (_, i) => ({
      teamNo: i + 1,
      name: `TEAM ${String(i + 1).padStart(2, '0')}`,
      logoUrl: null,
    })),
    matchId: null,
    phase: 'idle',
    scores: {},
    wipeOrder: [],
    rounds: [],
    overlays: {
      leaderboard: true,
      top4: false,
      postgame: false,
      recap: false,
      wwcd: false,
      elimination: true,
    },
  };
}

export class Engine {
  private data: Snapshot;
  /** Scores before each change of this match. Not saved to disk. */
  private undoStack: Pick<Snapshot, 'scores' | 'wipeOrder'>[] = [];
  private readonly onChange: (snapshot: Snapshot) => void;

  constructor(snapshot: Snapshot, onChange: (snapshot: Snapshot) => void = () => {}) {
    this.data = structuredClone(snapshot);
    this.onChange = onChange;
  }

  getState(): AppState {
    const match = this.matchState();
    return {
      event: this.data.event,
      match,
      rounds: this.scoredRounds(),
      standings: this.standings(match),
      overlays: this.data.overlays,
      undoCount: this.undoStack.length,
    };
  }

  startMatch(name?: string): void {
    if (this.data.phase === 'live') throw new RuleError('Match masih berlangsung.');
    if (this.data.roster.length < 2) throw new RuleError('Isi minimal 2 tim dulu.');
    if (this.data.rounds.length >= MAX_ROUNDS) {
      throw new RuleError(`Sudah ${MAX_ROUNDS} ronde. Mulai event baru untuk lanjut.`);
    }
    const base = name?.trim() || `ROUND ${this.data.rounds.length + 1}`;
    let matchId = base;
    for (let n = 2; this.data.rounds.some((r) => r.matchId === matchId); n += 1) {
      matchId = `${base} (${n})`;
    }
    this.clearMatch();
    this.data.matchId = matchId;
    this.data.phase = 'live';
    this.commit();
  }

  endMatch(): void {
    if (this.data.phase !== 'live') throw new RuleError('Tidak ada match yang berlangsung.');
    this.data.phase = 'ended';
    this.commit();
  }

  /** Back to standby. A match that already ended keeps its saved round. */
  resetMatch(): void {
    this.clearMatch();
    this.commit();
  }

  updateTeam(update: TeamUpdate): void {
    const { teamNo } = update;
    if (this.data.phase === 'idle') throw new RuleError('Mulai match dulu sebelum mengisi skor.');
    if (!this.data.roster.some((t) => t.teamNo === teamNo)) {
      throw new RuleError(`Tim ${teamNo} tidak ada.`);
    }
    const score = this.score(teamNo);
    const kills = Math.max(0, (update.kills ?? score.kills) + (update.deltaKills ?? 0));
    const aliveCount = update.aliveCount ?? score.aliveCount;
    if (kills === score.kills && aliveCount === score.aliveCount) return;

    const { scores, wipeOrder } = this.data;
    this.undoStack.push(structuredClone({ scores, wipeOrder }));
    if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
    this.data.scores[teamNo] = { kills, aliveCount };

    const wiped = this.data.wipeOrder.includes(teamNo);
    if (aliveCount === 0 && !wiped) this.data.wipeOrder.push(teamNo);
    if (aliveCount > 0 && wiped) {
      this.data.wipeOrder = this.data.wipeOrder.filter((n) => n !== teamNo);
    }
    this.commit();
  }

  undo(): void {
    const previous = this.undoStack.pop();
    if (!previous) throw new RuleError('Tidak ada yang bisa dibatalkan.');
    Object.assign(this.data, previous);
    this.commit();
  }

  setRoster(roster: RosterTeam[]): void {
    const next = [...roster].sort((a, b) => a.teamNo - b.teamNo);
    const slots = (teams: RosterTeam[]) => teams.map((t) => t.teamNo).join();
    if (new Set(next.map((t) => t.teamNo)).size !== next.length) {
      throw new RuleError('Ada nomor slot yang dobel.');
    }
    if (this.data.phase !== 'idle' && slots(next) !== slots(this.data.roster)) {
      throw new RuleError('Slot tim tidak bisa ditambah atau dihapus sebelum match di-reset.');
    }
    this.data.roster = next;
    this.commit();
  }

  setEvent(event: EventSettings): void {
    this.data.event = event;
    this.commit();
  }

  setOverlays(overlays: Partial<Record<OverlayId, boolean>>): void {
    Object.assign(this.data.overlays, overlays);
    this.commit();
  }

  deleteRound(index: number): void {
    const round = this.data.rounds[index];
    if (!round) throw new RuleError('Ronde tidak ditemukan.');
    this.data.rounds.splice(index, 1);
    // The ended match would otherwise save itself again on the next change.
    if (round.matchId === this.data.matchId) this.clearMatch();
    this.commit();
  }

  /** Corrects a round that is no longer the current match. */
  editRound(index: number, results: ResultInput[]): void {
    const round = this.data.rounds[index];
    if (!round) throw new RuleError('Ronde tidak ditemukan.');
    if (round.matchId === this.data.matchId) {
      throw new RuleError('Ronde ini masih terbuka. Koreksi di tab Match.');
    }
    checkResults(results, round.teams);
    const byTeam = new Map(results.map((r) => [r.teamNo, r]));
    round.teams = round.teams.map((team) => {
      const { placement, kills } = byTeam.get(team.teamNo)!;
      return { ...team, placement, kills };
    });
    this.commit();
  }

  /** Adds rounds, or overwrites those with the same name. All of them or none. */
  importRounds(imported: { matchId: string; teams: ResultInput[] }[]): void {
    if (this.data.phase === 'live') throw new RuleError('Akhiri atau reset match dulu.');
    const rounds = structuredClone(this.data.rounds);
    for (const { matchId, teams } of imported) {
      if (matchId === this.data.matchId) {
        throw new RuleError(`${matchId} masih terbuka. Reset match dulu, hasilnya tetap tersimpan.`);
      }
      const index = rounds.findIndex((r) => r.matchId === matchId);
      const known = rounds[index]?.teams ?? this.data.roster;
      checkResults(teams, known);
      const names = new Map(known.map((t) => [t.teamNo, t.name]));
      const round = {
        matchId,
        endedAt: index === -1 ? Date.now() : rounds[index]!.endedAt,
        teams: teams.map((t) => ({ ...t, name: names.get(t.teamNo)! })),
      };
      if (index === -1) rounds.push(round);
      else rounds[index] = round;
    }
    if (rounds.length > MAX_ROUNDS) throw new RuleError(`Maksimal ${MAX_ROUNDS} ronde per event.`);
    this.data.rounds = rounds;
    this.commit();
  }

  /** The event so far, to be kept before starting a new one. Null if nothing was played. */
  archive(): ArchivedEvent | null {
    if (this.data.phase === 'live') throw new RuleError('Akhiri atau reset match dulu.');
    if (this.data.rounds.length === 0) return null;
    const { event, rounds, standings } = this.getState();
    const endedAt = Date.now();
    return { id: String(endedAt), title: event.title, endedAt, rounds, standings };
  }

  /** Clears the match and all rounds. Teams, logos and event settings stay. */
  newEvent(): void {
    this.data.rounds = [];
    this.clearMatch();
    this.commit();
  }

  private score(teamNo: number) {
    return this.data.scores[teamNo] ?? { aliveCount: SQUAD_SIZE, kills: 0 };
  }

  private clearMatch(): void {
    this.data.matchId = null;
    this.data.phase = 'idle';
    this.data.scores = {};
    this.data.wipeOrder = [];
    this.undoStack = [];
  }

  private matchState(): MatchState {
    const { roster, phase, matchId, wipeOrder } = this.data;
    const placements = new Map(wipeOrder.map((teamNo, i) => [teamNo, roster.length - i]));
    // A sole survivor has won already, no need to wait for the operator.
    if (phase === 'ended' || (phase === 'live' && placements.size === roster.length - 1)) {
      // Normally one team is left. If more are, the fuller squad places higher.
      roster
        .filter((t) => !placements.has(t.teamNo))
        .map((t) => ({ teamNo: t.teamNo, ...this.score(t.teamNo) }))
        .sort((a, b) => b.aliveCount - a.aliveCount || b.kills - a.kills || a.teamNo - b.teamNo)
        .forEach((t, i) => placements.set(t.teamNo, i + 1));
    }
    const teams = roster.map((entry) => {
      const { aliveCount, kills } = this.score(entry.teamNo);
      const placement = placements.get(entry.teamNo) ?? null;
      return {
        ...entry,
        aliveCount,
        isEliminated: aliveCount === 0,
        kills,
        placement,
        ...points(this.data.event.scoring, placement, kills),
        wwcd: placement === 1 ? 1 : 0,
      };
    });
    return { matchId, phase, teams: rankTeams(teams) };
  }

  private scoredRounds(): Round[] {
    return this.data.rounds.map((round) => ({
      ...round,
      teams: round.teams
        .map((t) => ({ ...t, ...points(this.data.event.scoring, t.placement, t.kills) }))
        .sort((a, b) => a.placement - b.placement),
    }));
  }

  private standings(match: MatchState): Team[] {
    // An ended match is already one of the rounds.
    const live = match.phase === 'live' ? match.teams : [];
    const results = [...this.scoredRounds().flatMap((r) => r.teams), ...live];
    return rankTeams(
      match.teams.map(({ rank: _rank, ...team }) => {
        const own = results.filter((r) => r.teamNo === team.teamNo);
        const sum = (pick: (r: (typeof own)[number]) => number) =>
          own.reduce((total, r) => total + pick(r), 0);
        return {
          ...team,
          kills: sum((r) => r.kills),
          placementPoints: sum((r) => r.placementPoints),
          totalPoints: sum((r) => r.totalPoints),
          wwcd: own.filter((r) => r.placement === 1).length,
        };
      }),
    );
  }

  private commit(): void {
    if (this.data.phase === 'ended') this.saveRound();
    this.onChange(this.data);
  }

  /** Corrections made after the match ended update the same round. */
  private saveRound(): void {
    const match = this.matchState();
    const index = this.data.rounds.findIndex((r) => r.matchId === match.matchId);
    const round: Round<RawResult> = {
      matchId: match.matchId!,
      endedAt: this.data.rounds[index]?.endedAt ?? Date.now(),
      teams: match.teams.map(({ teamNo, name, placement, kills }) => ({
        teamNo,
        name,
        placement: placement!,
        kills,
      })),
    };
    if (index === -1) this.data.rounds.push(round);
    else this.data.rounds[index] = round;
  }
}
