import { create } from 'zustand';
import type { AppState, OverlayId, Viewers } from '../../../shared/types.ts';
import { useEliminationStore } from './eliminations.ts';

interface LiveStore {
  state: AppState | null;
  connected: boolean;
  viewers: Viewers;
}

export const useLive = create<LiveStore>(() => ({ state: null, connected: false, viewers: {} }));

/** Keeps the page in step with the server. The last state stays up if it drops. */
export function connect(overlay?: OverlayId): void {
  const source = new EventSource(overlay ? `/api/live?overlay=${overlay}` : '/api/live');
  source.addEventListener('state', (event) => {
    const state = JSON.parse(event.data) as AppState;
    useLive.setState({ state, connected: true });
    useEliminationStore.getState().observe(state);
  });
  source.addEventListener('viewers', (event) => {
    useLive.setState({ viewers: JSON.parse(event.data) as Viewers });
  });
  source.addEventListener('test-elimination', () => {
    useEliminationStore.getState().show({
      teamNo: 0, name: 'TEST TEAM', placement: 8, kills: 6, totalPoints: 7, logoUrl: null,
    });
  });
  source.onerror = () => {
    useLive.setState({ connected: false });
    // The browser retries by itself, except after an HTTP error.
    if (source.readyState === EventSource.CLOSED) setTimeout(() => connect(overlay), 2000);
  };
}
