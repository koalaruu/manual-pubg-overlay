import { create } from 'zustand';
import type { AppState } from '../../../shared/types.ts';

export interface Elimination {
  teamNo: number;
  name: string;
  placement: number;
  kills: number;
  totalPoints: number;
  logoUrl: string | null;
}

interface EliminationStore {
  queue: (Elimination & { id: number })[];
  observe(state: AppState): void;
  show(item: Elimination): void;
  dismiss(): void;
  clear(): void;
}

let nextId = 1;
let seen: { matchId: string | null; teams: Set<number> } | null = null;

export const useEliminationStore = create<EliminationStore>((set, get) => ({
  queue: [],

  /** Queues a popup for each team wiped since the previous state. */
  observe: ({ match, overlays }) => {
    const teams = new Set(match.teams.filter((t) => t.isEliminated).map((t) => t.teamNo));
    const previous = seen;
    seen = { matchId: match.matchId, teams };
    // Nothing to compare with yet: do not replay wipes from before the page opened.
    if (!previous || previous.matchId !== match.matchId) {
      set({ queue: [] });
      return;
    }
    set({ queue: get().queue.filter((item) => item.teamNo === 0 || teams.has(item.teamNo)) });
    if (!overlays.elimination) return;
    for (const team of match.teams) {
      if (team.isEliminated && !previous.teams.has(team.teamNo)) {
        get().show({ ...team, placement: team.placement ?? team.rank });
      }
    }
  },
  show: (item) => set({ queue: [...get().queue, { ...item, id: nextId++ }] }),
  dismiss: () => set({ queue: get().queue.slice(1) }),
  clear: () => set({ queue: [] }),
}));
