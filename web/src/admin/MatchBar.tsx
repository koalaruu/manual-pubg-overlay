import { useState } from 'react';
import type { AppState } from '../../../shared/types.ts';
import { api } from '../lib/api.ts';
import { attempt } from './toast.tsx';
import { Button, ConfirmDialog, inputClass } from './ui.tsx';

const PHASE = {
  idle: ['Standby', 'bg-zinc-500/20 text-zinc-300'],
  live: ['Match berlangsung', 'bg-emerald-500/20 text-emerald-400'],
  ended: ['Match selesai', 'bg-purple-500/20 text-purple-300'],
} as const;

/** Start, end, reset and undo. */
export function MatchBar({ state }: { state: AppState }) {
  const { match, rounds } = state;
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<'end' | 'reset' | null>(null);

  const alive = match.teams.filter((t) => !t.isEliminated);
  const [phaseLabel, phaseClass] = PHASE[match.phase];
  const start = async () => {
    if (await attempt(() => api.startMatch(name), 'Match dimulai')) setName('');
  };

  return (
    <>
      {confirm === 'end' && (
        <ConfirmDialog
          title="Akhiri match ini?"
          confirmLabel="Akhiri match"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            void attempt(api.endMatch, 'Match selesai, ronde tersimpan');
          }}
        >
          {alive.length > 1
            ? `Masih ada ${alive.length} tim hidup. Urutan mereka ditentukan dari jumlah pemain, lalu kill.`
            : 'Poin penempatan dikunci dan hasilnya disimpan sebagai ronde. Skor masih bisa dikoreksi setelahnya.'}
        </ConfirmDialog>
      )}
      {confirm === 'reset' && (
        <ConfirmDialog
          title="Reset ke standby?"
          confirmLabel="Reset"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            void attempt(api.resetMatch, 'Kembali ke standby');
          }}
        >
          {match.phase === 'live'
            ? 'Semua kill dan urutan eliminasi match ini akan hilang.'
            : 'Hasil ronde yang sudah selesai tetap tersimpan.'}
        </ConfirmDialog>
      )}

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${phaseClass}`}>{phaseLabel}</span>
          <span className="text-sm font-semibold">{match.matchId}</span>
          <span className="text-xs text-muted-foreground">
            {alive.length} / {match.teams.length} tim hidup · {match.teams.reduce((sum, t) => sum + t.kills, 0)} kill
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {match.phase !== 'live' && (
            <>
              <input
                className={`${inputClass} w-44`}
                maxLength={40}
                aria-label="Nama match"
                placeholder={`ROUND ${rounds.length + 1}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Button variant="go" onClick={() => void start()}>▶ Mulai match</Button>
            </>
          )}
          {match.phase !== 'idle' && (
            <Button disabled={state.undoCount === 0} title="Batalkan perubahan skor terakhir" onClick={() => void attempt(api.undo)}>
              ↶ Undo{state.undoCount > 0 && ` (${state.undoCount})`}
            </Button>
          )}
          {match.phase === 'live' && <Button variant="primary" onClick={() => setConfirm('end')}>⏹ Akhiri match</Button>}
          {match.phase !== 'idle' && <Button variant="danger" onClick={() => setConfirm('reset')}>Reset</Button>}
        </div>
      </section>
    </>
  );
}
