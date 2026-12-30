import type { AppState, ArchivedEvent, EventSettings, OverlayId, RosterTeam } from '../../../shared/types.ts';
import { useLive } from './live.ts';

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      ...(body === undefined
        ? {}
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('Server tidak bisa dihubungi. Pastikan aplikasinya masih berjalan.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error ?? `Server menjawab ${response.status}`);
  return data as T;
}

async function change(method: string, path: string, body?: unknown): Promise<void> {
  useLive.setState({ state: await send<AppState>(method, path, body) });
}

export const api = {
  startMatch: (name: string) => change('POST', '/match/start', { name }),
  endMatch: () => change('POST', '/match/end'),
  resetMatch: () => change('POST', '/match/reset'),
  updateTeam: (update: { teamNo: number; kills?: number; deltaKills?: number; aliveCount?: number }) =>
    change('POST', '/match/team', update),
  setRoster: (teams: RosterTeam[]) => change('PUT', '/roster', teams),
  uploadLogo: async (teamNo: number, dataUrl: string) =>
    (await send<{ logoUrl: string }>('PUT', `/logos/${teamNo}`, { dataUrl })).logoUrl,
  setEvent: (event: EventSettings) => change('PUT', '/event', event),
  newEvent: () => change('POST', '/event/new'),
  editRound: (round: number, teams: { teamNo: number; placement: number; kills: number }[]) =>
    change('PUT', `/rounds/${round}`, teams),
  importRounds: (rounds: { matchId: string; teams: { teamNo: number; placement: number; kills: number }[] }[]) =>
    change('POST', '/rounds/import', rounds.map(({ matchId, teams }) => ({ matchId, teams }))),
  history: () => send<ArchivedEvent[]>('GET', '/history'),
  deleteHistory: (id: string) => send<ArchivedEvent[]>('DELETE', `/history/${id}`),
  deleteRound: (round: number) => change('DELETE', `/rounds/${round}`),
  undo: () => change('POST', '/match/undo'),
  setOverlays: (overlays: Partial<Record<OverlayId, boolean>>) => change('PUT', '/overlays', overlays),
  testElimination: () => send('POST', '/overlays/elimination/test'),
};
