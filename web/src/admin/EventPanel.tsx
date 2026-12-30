import { useState } from 'react';
import { DEFAULT_SCORING } from '../../../shared/scoring.ts';
import type { AppState, EventSettings, Scoring } from '../../../shared/types.ts';
import { api } from '../lib/api.ts';
import { attempt } from './toast.tsx';
import { Button, inputClass, Panel } from './ui.tsx';

const FIELDS = [
  ['title', 'Nama event', 60],
  ['organizer', 'Penyelenggara', 60],
  ['tagline', 'Tagline', 40],
] as const;
const MIN_PLACES = 16;

export function EventPanel({ state }: { state: AppState }) {
  const [draft, setDraft] = useState<EventSettings | null>(null);
  const event = draft ?? state.event;
  const { scoring } = event;
  const setScoring = (next: Scoring) => setDraft({ ...event, scoring: next });
  const places = Math.max(MIN_PLACES, state.match.teams.length, scoring.placement.length);

  const save = async () => {
    if (await attempt(() => api.setEvent(event), 'Pengaturan tersimpan')) setDraft(null);
  };
  const actions = <Button variant="go" disabled={!draft} onClick={() => void save()}>Simpan</Button>;

  return (
    <>
      <Panel title="Tampilan event" actions={actions}>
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

      <Panel
        title="Aturan poin"
        actions={
          <>
            <Button onClick={() => setScoring(DEFAULT_SCORING)}>Pakai standar</Button>
            {actions}
          </>
        }
      >
        <p className="mb-3 text-sm text-muted-foreground">
          Poin dihitung otomatis: kill × poin per kill, ditambah poin peringkat. Kalau aturan diubah, semua ronde di event ini dihitung ulang.
        </p>
        <div className="w-20">
          <PointInput label="Per kill" value={scoring.perKill} onChange={(perKill) => setScoring({ ...scoring, perKill })} />
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {Array.from({ length: places }, (_, i) => (
            <PointInput
              key={i}
              label={`#${i + 1}`}
              value={scoring.placement[i] ?? 0}
              onChange={(value) => {
                const placement = Array.from({ length: places }, (_, n) => (n === i ? value : (scoring.placement[n] ?? 0)));
                while (placement.at(-1) === 0) placement.pop();
                setScoring({ ...scoring, placement });
              }}
            />
          ))}
        </div>
      </Panel>
    </>
  );
}

function PointInput({ label, value, onChange }: { label: string; value: number; onChange(value: number): void }) {
  return (
    <label className="grid min-w-0 gap-1 text-xs font-semibold">
      {label}
      <input
        inputMode="numeric"
        className={`${inputClass} w-full min-w-0 px-2 text-center font-mono`}
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isInteger(next) && next >= 0 && next <= 100) onChange(next);
        }}
      />
    </label>
  );
}
