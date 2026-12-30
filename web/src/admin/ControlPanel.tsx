import { useEffect, useRef, useState, type ReactNode } from 'react';
import { OVERLAY_IDS, type AppState, type OverlayId } from '../../../shared/types.ts';
import { api } from '../lib/api.ts';
import { useEliminationStore } from '../lib/eliminations.ts';
import { useLive } from '../lib/live.ts';
import { EliminationPopup } from '../overlays/EliminationPopup.tsx';
import { OverlayContent } from '../overlays/OverlayContent.tsx';
import { MatchBar } from './MatchBar.tsx';
import { ScoreList } from './ScoreList.tsx';
import { attempt } from './toast.tsx';
import { Button, Panel } from './ui.tsx';

/** Bottom to top, the order recommended for the sources in OBS. */
const LAYERS = ['leaderboard', 'top4', 'postgame', 'recap', 'wwcd'] as const;

const NAMES: Record<OverlayId, string> = {
  leaderboard: 'Leaderboard',
  top4: 'Top 4',
  postgame: 'Postgame',
  recap: 'Recap',
  wwcd: 'WWCD',
  elimination: 'Pop-up eliminasi',
};

/** One click shows exactly these overlays and hides the others. */
const SCENES: { name: string; show: (typeof LAYERS)[number][] }[] = [
  { name: 'Match', show: ['leaderboard'] },
  { name: 'Zona akhir', show: ['leaderboard', 'top4'] },
  { name: 'WWCD', show: ['wwcd'] },
  { name: 'Postgame', show: ['postgame'] },
  { name: 'Recap', show: ['recap'] },
  { name: 'Kosong', show: [] },
];

export function ControlPanel({ state }: { state: AppState }) {
  const { overlays, event } = state;
  const clearPopups = useEliminationStore((s) => s.clear);
  // Popups that queued up while another tab was open are old news.
  useEffect(clearPopups, [clearPopups]);

  return (
    <>
      <MatchBar state={state} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Scrolls on its own, so the preview stays in view while scoring. */}
        <div className="xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto">
          <ScoreList match={state.match} />
        </div>

        <div className="order-first grid gap-4 xl:order-none">
          <Panel title="Sedang tampil di siaran">
            <div className="mb-3 flex flex-wrap gap-2">
              {SCENES.map(({ name, show }) => {
                const active = LAYERS.every((id) => overlays[id] === show.includes(id));
                return (
                  <Button
                    key={name}
                    variant={active ? 'go' : 'plain'}
                    aria-pressed={active}
                    onClick={() =>
                      void attempt(() => api.setOverlays(Object.fromEntries(LAYERS.map((id) => [id, show.includes(id)]))))
                    }
                  >
                    {name}
                  </Button>
                );
              })}
            </div>
            <Screen>
              {LAYERS.filter((id) => overlays[id]).map((id) => (
                <div key={id} className="absolute inset-0">
                  <OverlayContent id={id} state={state} animate={false} />
                </div>
              ))}
              <EliminationPopup label={event.organizer || event.title} />
            </Screen>
          </Panel>

          <Panel title="Semua overlay">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {OVERLAY_IDS.map((id) => <OverlayTile key={id} id={id} state={state} />)}
            </div>
          </Panel>

          <Standings state={state} />
        </div>
      </div>
    </>
  );
}

function OverlayTile({ id, state }: { id: OverlayId; state: AppState }) {
  const visible = state.overlays[id];
  const pages = useLive((s) => s.viewers[id] ?? 0);
  const popup = id === 'elimination';
  const noWinner = id === 'wwcd' && !state.match.teams.some((t) => t.placement === 1);

  return (
    <div className={`overflow-hidden rounded-lg border ${visible ? 'border-emerald-500' : 'border-border'}`}>
      <Screen>
        {popup || noWinner ? (
          <p className="flex h-full items-center justify-center px-40 text-center text-7xl text-white/60">
            {popup ? 'Muncul otomatis saat tim gugur' : 'Belum ada juara'}
          </p>
        ) : (
          <OverlayContent id={id} state={state} animate={false} />
        )}
      </Screen>
      <div className="flex flex-wrap items-center justify-between gap-2 bg-muted p-2">
        <div>
          <p className="text-xs font-bold">{NAMES[id]}</p>
          <p className={`text-[11px] ${pages > 0 ? 'text-emerald-400' : 'text-muted-foreground'}`}>
            {pages > 0 ? `${pages} halaman terhubung` : 'Belum dibuka di OBS'}
          </p>
        </div>
        <div className="flex gap-1">
          {popup && <Button className="px-2" onClick={() => void attempt(api.testElimination)}>Test</Button>}
          <Button
            className="px-2"
            variant={visible ? 'danger' : 'go'}
            aria-label={`${visible ? 'Matikan' : 'Tampilkan'} ${NAMES[id]}`}
            onClick={() => void attempt(() => api.setOverlays({ [id]: !visible }))}
          >
            {visible ? 'Matikan' : popup ? 'Nyalakan' : 'Tampilkan'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Standings({ state }: { state: AppState }) {
  const [overall, setOverall] = useState(true);
  const teams = overall ? state.standings : state.match.teams;
  return (
    <Panel
      title="Klasemen"
      actions={
        <>
          <Button variant={overall ? 'primary' : 'plain'} aria-pressed={overall} onClick={() => setOverall(true)}>Semua ronde</Button>
          <Button variant={overall ? 'plain' : 'primary'} aria-pressed={!overall} onClick={() => setOverall(false)}>Match ini</Button>
        </>
      }
    >
      <ol className="columns-1 gap-6 text-sm sm:columns-2">
        {teams.map((t) => (
          <li key={t.teamNo} className="flex items-center gap-2 border-b border-border py-1">
            <span className="w-6 text-right font-mono text-xs text-muted-foreground">{t.rank}</span>
            <span className="min-w-0 flex-1 truncate">{t.name}</span>
            {t.wwcd > 0 && <span className="text-xs">🍗{t.wwcd > 1 && t.wwcd}</span>}
            <span className="w-14 text-right text-xs text-muted-foreground">{t.kills} kill</span>
            <strong className="w-9 text-right font-mono text-primary">{t.totalPoints}</strong>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

/** Shows 1920 x 1080 content scaled to the width available. */
function Screen({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry!.contentRect.width / 1920));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} inert className="relative aspect-video overflow-hidden bg-[#39434d]">
      <div className="absolute top-0 left-0 h-[1080px] w-[1920px] origin-top-left" style={{ transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}
