import { create } from 'zustand';
import type { AppState } from '../../../shared/types.ts';
import { useEliminationStore } from './eliminations.ts';

interface LiveStore {
  state: AppState | null;
  connected: boolean;
}

export const useLive = create<LiveStore>(() => ({ state: null, connected: false }));

/** Keeps the page in step with the server. The last state stays up if it drops. */
export function connect(): void {
  const source = new EventSource('/api/live');
  source.addEventListener('state', (event) => {
    const state = JSON.parse(event.data) as AppState;
    useLive.setState({ state, connected: true });
    useEliminationStore.getState().observe(state);
  });
  source.addEventListener('test-elimination', () => {
    useEliminationStore.getState().show({
      teamNo: 0, name: 'TEST TEAM', placement: 8, kills: 6, totalPoints: 7, logoUrl: null,
    });
  });
  source.onerror = () => {
    useLive.setState({ connected: false });
    // The browser retries by itself, except after an HTTP error.
    if (source.readyState === EventSource.CLOSED) setTimeout(connect, 2000);
  };
}
