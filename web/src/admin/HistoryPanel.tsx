import { useEffect, useState } from 'react';
import { MAX_ROUNDS, type AppState, type ArchivedEvent, type Round, type Team } from '../../../shared/types.ts';
import { api } from '../lib/api.ts';
import { exportEvent, exportRound, exportRoundTemplate, readExcel } from '../lib/excel.ts';
import { parseRounds, type ImportedRound } from '../lib/excel-parse.ts';
import { attempt } from './toast.tsx';
import { Button, ConfirmDialog, ExcelButton, inputClass, Panel } from './ui.tsx';

type Pending = { kind: 'new' } | { kind: 'round'; round: number } | { kind: 'event'; event: ArchivedEvent };

const formatTime = (time: number | null) =>
  time === null ? '' : new Date(time).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export function HistoryPanel({ state }: { state: AppState }) {
  const { event, rounds, standings, match } = state;
  const [past, setPast] = useState<ArchivedEvent[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [imported, setImported] = useState<ImportedRound[] | null>(null);
  const live = match.phase === 'live';
  const roster = [...match.teams].sort((a, b) => a.teamNo - b.teamNo);
  const names = new Map(roster.map((t) => [t.teamNo, t.name]));
  const readRounds = (file: File) =>
    void attempt(async () => setImported(parseRounds(await readExcel(file), roster, rounds)));
  const applyImport = async () => {
    const next = imported!;
    setImported(null);
    await attempt(() => api.importRounds(next), `${next.length} ronde diimpor, poin dihitung ulang`);
  };
  const load = () => attempt(async () => setPast(await api.history()));
  useEffect(() => void load(), []);

  const run = async () => {
    const action = pending;
    setPending(null);
    if (action?.kind === 'new' && (await attempt(api.newEvent, 'Event disimpan ke riwayat'))) await load();
    if (action?.kind === 'round') await attempt(() => api.deleteRound(action.round), 'Ronde dihapus');
    if (action?.kind === 'event') {
      await attempt(async () => setPast(await api.deleteHistory(action.event.id)), 'Event dihapus');
    }
  };

  return (
    <>
      {pending && (
        <ConfirmDialog
          title={pending.kind === 'new' ? 'Mulai event baru?' : pending.kind === 'round' ? `Hapus ronde ${pending.round}?` : `Hapus ${pending.event.title}?`}
          confirmLabel={pending.kind === 'new' ? 'Mulai event baru' : 'Hapus permanen'}
          onCancel={() => setPending(null)}
          onConfirm={() => void run()}
        >
          {pending.kind === 'new' && 'Event ini dipindah ke Event sebelumnya dan poin mulai dari nol. Daftar tim, logo, dan aturan poin tetap sama.'}
          {pending.kind === 'round' && 'Hasil ronde ini dihapus permanen dan total poin dihitung ulang.'}
          {pending.kind === 'event' && 'Semua hasil event ini dihapus permanen dan tidak bisa dikembalikan.'}
        </ConfirmDialog>
      )}

      {imported && (
        <ConfirmDialog title={`Impor ${imported.length} ronde?`} confirmLabel="Impor" onCancel={() => setImported(null)} onConfirm={() => void applyImport()}>
          <ul className="grid gap-1">
            {imported.map((r) => (
              <li key={r.matchId}>
                <strong className="text-foreground">{r.matchId}</strong>: {r.replaces ? 'menimpa ronde yang ada' : 'ronde baru'}, WWCD{' '}
                {names.get(r.teams.find((t) => t.placement === 1)!.teamNo)}
              </li>
            ))}
          </ul>
        </ConfirmDialog>
      )}

      <Panel
        title={`${event.title} (${rounds.length} / ${MAX_ROUNDS} ronde)`}
        actions={
          <>
            <Button onClick={() => void attempt(() => exportRoundTemplate(`ROUND ${rounds.length + 1}`, roster))}>Template hasil</Button>
            <ExcelButton label="Impor Excel" disabled={live} title={live ? 'Akhiri atau reset match dulu' : undefined} onFile={readRounds} />
            <Button disabled={rounds.length === 0} onClick={() => void attempt(() => exportEvent(event.title, rounds, standings))}>Ekspor Excel</Button>
            <Button variant="danger" disabled={rounds.length === 0 || live} title={live ? 'Akhiri atau reset match dulu' : undefined} onClick={() => setPending({ kind: 'new' })}>Event baru</Button>
          </>
        }
      >
        {rounds.length === 0 && <p className="text-sm text-muted-foreground">Belum ada match selesai. Hasilnya masuk ke sini otomatis saat match diakhiri.</p>}
        <div className="grid gap-2">
          {rounds.map((round, i) => (
            <RoundItem
              key={round.matchId}
              title={event.title}
              round={round}
              number={i + 1}
              open={round.matchId === match.matchId}
              onDelete={() => setPending({ kind: 'round', round: i + 1 })}
            />
          ))}
        </div>
      </Panel>

      {past.length > 0 && (
        <Panel title="Event sebelumnya">
          <div className="grid gap-2">
            {past.map((e) => (
              <details key={e.id} className="rounded-lg border border-border bg-muted">
                <summary className="cursor-pointer p-3 text-sm">
                  <strong>{e.title}</strong>
                  <span className="text-muted-foreground"> · {formatTime(e.endedAt)} · {e.rounds.length} ronde · juara {e.standings[0]?.name}</span>
                </summary>
                <div className="grid gap-3 border-t border-border p-3">
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => void attempt(() => exportEvent(e.title, e.rounds, e.standings))}>Ekspor Excel</Button>
                    <Button variant="danger" onClick={() => setPending({ kind: 'event', event: e })}>Hapus</Button>
                  </div>
                  <StandingsTable teams={e.standings} />
                  {e.rounds.map((round, i) => <RoundItem key={round.matchId} title={e.title} round={round} number={i + 1} />)}
                </div>
              </details>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

const cell = 'px-2 py-1 text-right font-mono tabular-nums';

function StandingsTable({ teams }: { teams: Team[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr><th className={cell}>Rank</th><th className="px-2 text-left">Tim</th><th className={cell}>WWCD</th><th className={cell}>Kill</th><th className={cell}>Tempat</th><th className={cell}>Total</th></tr>
        </thead>
        <tbody>
          {teams.map((t) => (
            <tr key={t.teamNo} className="border-t border-border">
              <td className={cell}>{t.rank}</td><td className="px-2">{t.name}</td><td className={cell}>{t.wwcd}</td><td className={cell}>{t.kills}</td><td className={cell}>{t.placementPoints}</td><td className={`${cell} font-bold text-primary`}>{t.totalPoints}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Draft = Record<number, { placement: string; kills: string }>;

/** Without `onDelete` the round belongs to a past event and is read-only. */
function RoundItem(props: { title: string; round: Round; number: number; open?: boolean; onDelete?(): void }) {
  const { title, round, number, open, onDelete } = props;
  const [draft, setDraft] = useState<Draft | null>(null);
  const winner = round.teams[0];

  const startEdit = () =>
    setDraft(Object.fromEntries(round.teams.map((t) => [t.teamNo, { placement: String(t.placement), kills: String(t.kills) }])));
  const edit = (teamNo: number, change: Partial<Draft[number]>) =>
    setDraft((d) => d && { ...d, [teamNo]: { ...d[teamNo]!, ...change } });
  const save = async () => {
    const teams = round.teams.map(({ teamNo }) => ({
      teamNo,
      placement: Number.parseInt(draft![teamNo]!.placement, 10),
      kills: Number.parseInt(draft![teamNo]!.kills, 10),
    }));
    if (await attempt(() => api.editRound(number, teams), 'Koreksi tersimpan, poin dihitung ulang')) setDraft(null);
  };

  return (
    <details className="rounded-lg border border-border bg-muted">
      <summary className="cursor-pointer p-3 text-sm">
        <strong>R{number}</strong> · {round.matchId}
        <span className="text-muted-foreground">
          {round.endedAt && ` · ${formatTime(round.endedAt)}`}
          {winner && ` · WWCD ${winner.name}`}
        </span>
      </summary>
      <div className="grid gap-3 border-t border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          {draft ? (
            <>
              <Button variant="go" onClick={() => void save()}>Simpan koreksi</Button>
              <Button onClick={() => setDraft(null)}>Batal</Button>
            </>
          ) : (
            <>
              <Button onClick={() => void attempt(() => exportRound(title, round))}>Ekspor Excel</Button>
              {onDelete && !open && <Button onClick={startEdit}>Koreksi</Button>}
              {onDelete && <Button variant="danger" onClick={onDelete}>Hapus</Button>}
              {open && <span className="text-xs text-muted-foreground">Match ini masih terbuka, koreksi di tab Match.</span>}
            </>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr><th className={cell}>Tempat</th><th className="px-2 text-left">Tim</th><th className={cell}>Kill</th><th className={cell}>Poin kill</th><th className={cell}>Poin tempat</th><th className={cell}>Total</th></tr>
            </thead>
            <tbody>
              {round.teams.map((t) => {
                const d = draft?.[t.teamNo];
                const field = (key: 'placement' | 'kills', label: string) => (
                  <input inputMode="numeric" aria-label={`${label} ${t.name}`} className={`${inputClass} w-16 px-1 py-0.5 text-center`} value={d![key]} onChange={(e) => edit(t.teamNo, { [key]: e.target.value })} />
                );
                return (
                  <tr key={t.teamNo} className="border-t border-border">
                    <td className={cell}>{d ? field('placement', 'Tempat') : t.placement}</td>
                    <td className="px-2">{t.name}</td>
                    <td className={cell}>{d ? field('kills', 'Kill') : t.kills}</td>
                    <td className={cell}>{d ? '' : t.totalPoints - t.placementPoints}</td>
                    <td className={cell}>{d ? '' : t.placementPoints}</td>
                    <td className={`${cell} font-bold text-primary`}>{d ? '' : t.totalPoints}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}
