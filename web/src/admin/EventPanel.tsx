import { useState } from 'react';
import { MAX_ROUNDS, type AppState, type EventSettings } from '../../../shared/types.ts';
import { api } from '../lib/api.ts';
import { attempt } from './toast.tsx';
import { Button, ConfirmDialog, inputClass, Panel } from './ui.tsx';

const FIELDS = [
  ['title', 'Nama event', 60],
  ['organizer', 'Penyelenggara', 60],
  ['tagline', 'Tagline', 40],
] as const;

export function EventPanel({ state }: { state: AppState }) {
  const { rounds, match } = state;
  const [draft, setDraft] = useState<EventSettings | null>(null);
  const [confirm, setConfirm] = useState<number | 'new' | null>(null);
  const event = draft ?? state.event;
  const names = new Map(match.teams.map((t) => [t.teamNo, t.name]));

  const save = async () => {
    if (await attempt(() => api.setEvent(event), 'Event tersimpan')) setDraft(null);
  };
  const run = () => {
    if (confirm === 'new') void attempt(api.newEvent, 'Event baru siap');
    else if (confirm !== null) void attempt(() => api.deleteRound(confirm), 'Ronde dihapus');
    setConfirm(null);
  };

  return (
    <>
      {confirm !== null && (
        <ConfirmDialog
          title={confirm === 'new' ? 'Mulai event baru?' : `Hapus ronde ${confirm}?`}
          confirmLabel={confirm === 'new' ? 'Hapus semua ronde' : 'Hapus ronde'}
          onCancel={() => setConfirm(null)}
          onConfirm={run}
        >
          {confirm === 'new'
            ? 'Match dan semua hasil ronde akan dihapus permanen. Daftar tim, logo, dan nama event tetap ada. Export recap dulu kalau masih dibutuhkan.'
            : 'Hasil ronde ini dihapus permanen dan total poin dihitung ulang.'}
        </ConfirmDialog>
      )}

      <Panel title="Tampilan event" actions={<Button variant="go" disabled={!draft} onClick={() => void save()}>Simpan</Button>}>
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map(([key, label, max]) => (
            <label key={key} className="grid gap-1 text-xs font-semibold">
              {label}
              <input className={inputClass} maxLength={max} value={event[key]} onChange={(e) => setDraft({ ...event, [key]: e.target.value })} />
            </label>
          ))}
          <label className="grid gap-1 text-xs font-semibold">
            Poin di leaderboard
            <select
              className={inputClass}
              value={event.leaderboardPoints}
              onChange={(e) => setDraft({ ...event, leaderboardPoints: e.target.value as EventSettings['leaderboardPoints'] })}
            >
              <option value="match">Match ini saja</option>
              <option value="overall">Total semua ronde</option>
            </select>
          </label>
        </div>
      </Panel>

      <Panel title={`Ronde tersimpan (${rounds.length} / ${MAX_ROUNDS})`} actions={<Button variant="danger" onClick={() => setConfirm('new')}>Event baru</Button>}>
        {rounds.length === 0 && <p className="text-sm text-muted-foreground">Belum ada. Ronde tersimpan otomatis saat match diakhiri.</p>}
        <div className="grid gap-2">
          {rounds.map((round, i) => {
            const winner = round.teams.find((t) => t.placement === 1);
            return (
              <div key={round.matchId} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted p-3 text-sm">
                <span className="min-w-0 truncate">
                  <strong>R{i + 1}</strong> · {round.matchId}
                  {winner && <span className="text-muted-foreground"> · WWCD {names.get(winner.teamNo) ?? `slot ${winner.teamNo}`}</span>}
                </span>
                <Button variant="danger" onClick={() => setConfirm(i + 1)}>Hapus</Button>
              </div>
            );
          })}
        </div>
      </Panel>
    </>
  );
}
