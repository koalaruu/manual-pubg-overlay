import { useState } from 'react';
import { SQUAD_SIZE, type MatchState, type Team } from '../../../shared/types.ts';
import { api } from '../lib/api.ts';
import { attempt } from './toast.tsx';
import { Button, inputClass, Panel } from './ui.tsx';

export function ScoreList({ match }: { match: MatchState }) {
  const [search, setSearch] = useState('');
  const [aliveOnly, setAliveOnly] = useState(false);
  const query = search.trim().toLowerCase();
  // Slot order, so rows stay put while the operator is clicking.
  const teams = [...match.teams]
    .sort((a, b) => a.teamNo - b.teamNo)
    .filter((t) => !aliveOnly || !t.isEliminated)
    .filter((t) => t.name.toLowerCase().includes(query) || String(t.teamNo) === query);

  return (
    <Panel
      title="Skor tim"
      actions={
        <>
          <label className="flex items-center gap-1.5 text-xs">
            <input type="checkbox" checked={aliveOnly} onChange={(e) => setAliveOnly(e.target.checked)} />
            Yang hidup saja
          </label>
          <input
            className={`${inputClass} w-36 py-1 text-xs`}
            placeholder="Cari nama atau slot"
            aria-label="Cari tim"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </>
      }
    >
      {match.phase === 'idle' && <p className="mb-2 text-sm text-muted-foreground">Mulai match dulu untuk mengisi skor.</p>}
      <div className="grid gap-1">
        {teams.map((team) => <ScoreRow key={team.teamNo} team={team} disabled={match.phase === 'idle'} />)}
      </div>
    </Panel>
  );
}

function ScoreRow({ team, disabled }: { team: Team; disabled: boolean }) {
  const update = (change: { kills?: number; deltaKills?: number; aliveCount?: number }) =>
    void attempt(() => api.updateTeam({ teamNo: team.teamNo, ...change }));

  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-1 ${team.isEliminated ? 'bg-black/40' : 'bg-muted'}`}>
      <span className="w-5 shrink-0 text-center font-mono text-xs text-muted-foreground">{team.teamNo}</span>
      <span
        className={`min-w-28 flex-1 truncate text-sm font-bold ${team.isEliminated ? 'text-muted-foreground line-through' : ''}`}
        title={team.name}
      >
        {team.name}
      </span>
      <span
        className="w-20 shrink-0 text-right text-xs text-muted-foreground"
        title={`Kill ${team.totalPoints - team.placementPoints} + tempat ${team.placementPoints}`}
      >
        {team.placement && `#${team.placement} · `}
        <strong className="text-primary">{team.totalPoints} pts</strong>
      </span>
      <span className="flex shrink-0 gap-0.5" role="group" aria-label={`Pemain hidup ${team.name}`}>
        {Array.from({ length: SQUAD_SIZE + 1 }, (_, i) => SQUAD_SIZE - i).map((n) => (
          <button
            key={n}
            type="button"
            disabled={disabled}
            aria-pressed={team.aliveCount === n}
            title={n === 0 ? 'Wipe, semua gugur' : `${n} pemain hidup`}
            onClick={() => update({ aliveCount: n })}
            className={`size-7 rounded text-xs font-bold disabled:opacity-40 ${
              team.aliveCount !== n
                ? 'bg-secondary text-muted-foreground hover:text-foreground'
                : n === 0
                  ? 'bg-destructive text-white'
                  : 'bg-emerald-600 text-white'
            }`}
          >
            {n === 0 ? '✕' : n}
          </button>
        ))}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <Button className="px-2.5 py-1" disabled={disabled || team.kills === 0} aria-label={`Kurangi kill ${team.name}`} onClick={() => update({ deltaKills: -1 })}>−</Button>
        <KillInput kills={team.kills} disabled={disabled} label={`Kill ${team.name}`} onSave={(kills) => update({ kills })} />
        <Button className="px-2.5 py-1" variant="primary" disabled={disabled} aria-label={`Tambah kill ${team.name}`} onClick={() => update({ deltaKills: 1 })}>+</Button>
      </span>
    </div>
  );
}

/** Saves on Enter or when leaving the field, not on every keystroke. */
export function KillInput(props: { kills: number; disabled: boolean; label: string; onSave(kills: number): void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = () => {
    const kills = Number.parseInt(draft ?? '', 10);
    if (Number.isInteger(kills) && kills >= 0 && kills !== props.kills) props.onSave(kills);
    setDraft(null);
  };
  return (
    <input
      inputMode="numeric"
      aria-label={props.label}
      disabled={props.disabled}
      value={draft ?? props.kills}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className={`${inputClass} w-11 px-1 py-0.5 text-center font-mono font-bold disabled:opacity-40`}
    />
  );
}
