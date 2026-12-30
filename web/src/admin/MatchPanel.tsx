import { useState } from 'react';
import { SQUAD_SIZE, type AppState, type Team } from '../../../shared/types.ts';
import { api } from '../lib/api.ts';
import { MatchBar } from './MatchBar.tsx';
import { KillInput } from './ScoreList.tsx';
import { attempt } from './toast.tsx';
import { Button, inputClass, Panel } from './ui.tsx';

export function MatchPanel({ state }: { state: AppState }) {
  const { match } = state;
  const [search, setSearch] = useState('');
  const alive = match.teams.filter((t) => !t.isEliminated);
  // Slot order, so rows stay put while the operator is clicking.
  const teams = [...match.teams]
    .sort((a, b) => a.teamNo - b.teamNo)
    .filter((t) => t.name.toLowerCase().includes(search.trim().toLowerCase()) || String(t.teamNo) === search.trim());

  return (
    <>
      <MatchBar state={state} />

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Tim bertahan" value={`${alive.length} / ${match.teams.length}`} />
        <Stat label="Total kill" value={match.teams.reduce((sum, t) => sum + t.kills, 0)} />
        <Stat label="Poin tertinggi" value={match.phase === 'idle' ? '-' : (match.teams[0]?.name ?? '-')} />
      </div>

      <Panel
        title="Kontrol tim"
        actions={
          <input
            className={`${inputClass} w-52`}
            placeholder="Cari nama atau slot"
            aria-label="Cari tim"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
      >
        {match.phase === 'idle' && <p className="mb-3 text-sm text-muted-foreground">Mulai match dulu untuk mengisi skor.</p>}
        <div className="grid gap-2">
          {teams.map((team) => <TeamRow key={team.teamNo} team={team} disabled={match.phase === 'idle'} />)}
        </div>
      </Panel>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-xl font-black text-primary">{value}</p>
    </div>
  );
}

function TeamRow({ team, disabled }: { team: Team; disabled: boolean }) {
  const update = (change: { kills?: number; deltaKills?: number; aliveCount?: number }) =>
    void attempt(() => api.updateTeam({ teamNo: team.teamNo, ...change }));

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-2.5 ${team.isEliminated ? 'bg-black/40' : 'bg-muted'}`}>
      <div className="flex w-60 min-w-0 items-center gap-3">
        <span className="w-6 shrink-0 text-center font-mono text-xs text-muted-foreground">{team.teamNo}</span>
        {team.logoUrl && <img src={team.logoUrl} alt="" className="size-7 shrink-0 object-contain" />}
        <div className="min-w-0">
          <p className={`truncate text-sm font-bold ${team.isEliminated ? 'text-muted-foreground' : ''}`}>{team.name}</p>
          <p className="text-[11px] text-muted-foreground">
            <strong className="text-foreground">{team.totalPoints} pts</strong> (kill {team.totalPoints - team.placementPoints} + tempat {team.placementPoints})
            {team.placement && ` · #${team.placement}`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1" role="group" aria-label={`Pemain hidup ${team.name}`}>
        {Array.from({ length: SQUAD_SIZE + 1 }, (_, i) => SQUAD_SIZE - i).map((n) => (
          <button
            key={n}
            type="button"
            disabled={disabled}
            aria-pressed={team.aliveCount === n}
            title={n === 0 ? 'Semua gugur' : `${n} pemain hidup`}
            onClick={() => update({ aliveCount: n })}
            className={`size-8 rounded-md text-xs font-bold disabled:opacity-40 ${
              team.aliveCount !== n
                ? 'bg-secondary text-muted-foreground hover:text-foreground'
                : n === 0
                  ? 'bg-destructive text-white'
                  : 'bg-emerald-600 text-white'
            }`}
          >
            {n}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">Kill</span>
        <Button disabled={disabled || team.kills === 0} aria-label={`Kurangi kill ${team.name}`} onClick={() => update({ deltaKills: -1 })}>−</Button>
        <KillInput kills={team.kills} disabled={disabled} label={`Kill ${team.name}`} onSave={(kills) => update({ kills })} />
        <Button variant="primary" disabled={disabled} aria-label={`Tambah kill ${team.name}`} onClick={() => update({ deltaKills: 1 })}>+</Button>
      </div>

      {team.isEliminated ? (
        <Button className="w-20" disabled={disabled} onClick={() => update({ aliveCount: SQUAD_SIZE })}>↺ Revive</Button>
      ) : (
        <Button className="w-20" variant="danger" disabled={disabled} onClick={() => update({ aliveCount: 0 })}>✕ Wipe</Button>
      )}
    </div>
  );
}
