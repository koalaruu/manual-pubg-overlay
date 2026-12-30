import { useState } from 'react';
import { useLive } from '../lib/live.ts';
import { ControlPanel } from './ControlPanel.tsx';
import { EventPanel } from './EventPanel.tsx';
import { HistoryPanel } from './HistoryPanel.tsx';
import { MatchPanel } from './MatchPanel.tsx';
import { OverlaysPanel } from './OverlaysPanel.tsx';
import { RosterPanel } from './RosterPanel.tsx';
import { Toasts } from './toast.tsx';

const TABS = [
  ['control', 'Panel Admin'],
  ['match', 'Match'],
  ['overlays', 'Overlay'],
  ['roster', 'Tim'],
  ['history', 'Riwayat'],
  ['event', 'Pengaturan'],
] as const;

export function AdminPage() {
  const { state, connected } = useLive();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('control');

  return (
    <div className={`mx-auto p-4 ${tab === 'control' ? 'max-w-[1900px]' : 'max-w-5xl sm:p-6'}`}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black">🍗 Manual PUBG Overlay</h1>
          <p className="text-xs text-muted-foreground">{state?.event.title}</p>
        </div>
        <nav className="flex gap-1 rounded-lg border border-border bg-card p-1">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                tab === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {!connected && (
        <p className="mb-4 rounded-lg border border-destructive bg-destructive/15 p-3 text-sm font-semibold">
          {state ? 'Koneksi ke server terputus. Mencoba lagi, perubahan belum tentu tersimpan.' : 'Menghubungkan ke server...'}
        </p>
      )}

      {state && (
        <main className="grid gap-4">
          {tab === 'control' && <ControlPanel state={state} />}
          {tab === 'match' && <MatchPanel state={state} />}
          {tab === 'overlays' && <OverlaysPanel state={state} />}
          {tab === 'roster' && <RosterPanel title={state.event.title} match={state.match} hasRounds={state.rounds.length > 0} />}
          {tab === 'history' && <HistoryPanel state={state} />}
          {tab === 'event' && <EventPanel state={state} />}
        </main>
      )}
      <Toasts />
    </div>
  );
}
