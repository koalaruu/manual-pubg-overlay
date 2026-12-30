import { motion } from 'motion/react';
import type { AppState } from '../../../shared/types.ts';
import { STAGE_STYLE } from './stage.ts';

/** 'all', 'totals', or one round: 'r1', 'r2', ... */
export type RecapMode = 'all' | 'totals' | `r${number}`;

export interface RecapOverlayProps {
  state: AppState;
  mode?: RecapMode;
  className?: string;
  animate?: boolean;
}

interface RoundStats {
  round: number;
  placement: number | null;
  kills: number;
  placementPoints: number;
  totalPoints: number;
  played: boolean;
}

interface TeamRecapEntry {
  teamNo: number;
  name: string;
  rounds: RoundStats[];
  wwcdCount: number;
  totalEliminations: number;
  totalPlacementPoints: number;
  totalPoints: number;
  rank: number;
}

const MIN_ROUND_COLUMNS = 4;

function buildRecap({ rounds, match, standings }: AppState): TeamRecapEntry[] {
  const played: { teams: { teamNo: number; placement: number | null; kills: number; placementPoints: number; totalPoints: number }[] }[] =
    match.phase === 'live' ? [...rounds, match] : rounds;
  const columns = Math.max(MIN_ROUND_COLUMNS, played.length);
  return standings.map((team) => ({
    teamNo: team.teamNo,
    name: team.name,
    rounds: Array.from({ length: columns }, (_, i) => {
      const result = played[i]?.teams.find((t) => t.teamNo === team.teamNo);
      return {
        round: i + 1,
        placement: result?.placement ?? null,
        kills: result?.kills ?? 0,
        placementPoints: result?.placementPoints ?? 0,
        totalPoints: result?.totalPoints ?? 0,
        played: result !== undefined,
      };
    }),
    wwcdCount: team.wwcd,
    totalEliminations: team.kills,
    totalPlacementPoints: team.placementPoints,
    totalPoints: team.totalPoints,
    rank: team.rank,
  }));
}

export function RecapOverlay({
  state,
  mode = 'all',
  className = 'w-screen h-screen',
  animate = true,
}: RecapOverlayProps) {
  const { event, rounds } = state;
  const recapTeams = buildRecap(state);
  const roundCount = recapTeams[0]?.rounds.length ?? MIN_ROUND_COLUMNS;

  // Divide into left (Top 8) and right (Bottom 8) to frame the center golden trophy
  const half = Math.ceil(recapTeams.length / 2);
  const leftTeams = recapTeams.slice(0, half);
  const rightTeams = recapTeams.slice(half);

  const leader = recapTeams.find((t) => t.totalPoints > 0);

  return (
    <div
      className={`relative overflow-hidden select-none font-sans text-white bg-black ${className}`}
    >
      {/* 3D Background  */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={STAGE_STYLE}
      />

      {/* Atmospheric Overlays: Dark vignette and glass gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/80 pointer-events-none" />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 50%, rgba(24, 18, 14, 0.25) 0%, rgba(10, 8, 6, 0.8) 75%, rgba(0, 0, 0, 0.95) 100%)',
        }}
      />

      {/* Main Container */}
      <div className="relative z-10 flex flex-col justify-between w-full h-full px-7 py-4 box-border">
        {/* TOP HEADER */}
        <header className="flex items-center justify-between border-b border-[#f5c553]/40 pb-2.5 bg-black/55 backdrop-blur-md px-5 py-2 rounded-xl shadow-[0_4px_30px_rgba(0,0,0,0.85)]">
          {/* Left Brand Badge */}
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center size-10 rounded-lg bg-gradient-to-br from-[#f5c553] via-[#ebb343] to-[#d49b35] text-[#18110a] shadow-lg border border-white/40 font-black text-lg">
              <svg className="size-5 text-[#18110a]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l2.4 7.4h7.6l-6.2 4.5 2.4 7.4-6.2-4.5-6.2 4.5 2.4-7.4-6.2-4.5h7.6z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-[#ffd24c] px-2 py-0.5 rounded bg-[#ffd24c]/15 border border-[#ffd24c]/30">
                  {event.title}
                </span>
                <span className="text-[10px] font-bold text-white/60 uppercase tracking-wider">
                  TOURNAMENT STANDINGS & RECAP
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wider bg-gradient-to-r from-white via-[#f5c553] to-[#e0a935] bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                {mode === 'all'
                  ? `ROUND 1 - ${roundCount} RECAP`
                  : mode === 'totals'
                    ? 'GRAND OVERALL STANDINGS'
                    : `ROUND ${mode.slice(1)} MATCH RECAP`}
              </h1>
            </div>
          </div>

          {/* Center Info Pill */}
          <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-1 rounded-full bg-[#18120e]/95 border border-[#d49b35]/40 shadow-inner">
            <span className="text-xs font-black text-[#ffd24c] uppercase tracking-wider">
              {rounds.length} ROUNDS DONE
            </span>
            <span className="text-zinc-500">&bull;</span>
            <span className="text-xs font-semibold text-white/80">{recapTeams.length} TEAMS</span>
            <span className="text-zinc-500">&bull;</span>
            <span className="text-xs font-bold text-[#2bb0b8] uppercase">
              {state.match.phase === 'live' ? 'LIVE' : 'RESULTS'}
            </span>
          </div>

        </header>

        {/* MAIN BODY: 2 Columns framing the Golden Trophy in the Center */}
        <div className="flex-1 flex items-stretch justify-between gap-4 my-2 min-h-0 w-full overflow-hidden">
          {/* LEFT COLUMN */}
          <div className="flex-1 min-w-0 flex flex-col justify-between bg-black/65 backdrop-blur-md rounded-xl p-2.5 border border-[#d49b35]/40 shadow-[0_8px_32px_rgba(0,0,0,0.9)]">
            <RecapTableHeader mode={mode} roundCount={roundCount} label={`RANKS 1 - ${leftTeams.length}`} />
            <div className="flex-1 flex flex-col justify-between gap-1 mt-1.5 overflow-hidden">
              {leftTeams.map((team, index) =>
                animate ? (
                  <motion.div
                    key={team.teamNo}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.02, duration: 0.25 }}
                    className="flex-1 min-h-0"
                  >
                    <RecapTeamRow team={team} mode={mode} isLeader={team.rank === 1} />
                  </motion.div>
                ) : (
                  <div key={team.teamNo} className="flex-1 min-h-0">
                    <RecapTeamRow team={team} mode={mode} isLeader={team.rank === 1} />
                  </div>
                ),
              )}
            </div>
          </div>

          {/* CENTER TROPHY FRAMING GAP: Leaves the trophy fully visible */}
          <div className="w-[130px] xl:w-[160px] shrink-0 flex flex-col items-center justify-end pb-3 pointer-events-none">
            {leader && (
              <div className="flex flex-col items-center text-center px-3 py-2 rounded-xl bg-black/80 backdrop-blur-md border border-[#f5c553]/70 shadow-[0_0_30px_rgba(245,197,83,0.4)] animate-pulse">
                <span className="text-[9px] font-black uppercase tracking-widest text-[#ffd24c]">
                  #1 CURRENT LEADER
                </span>
                <span className="text-sm font-black uppercase text-white truncate max-w-[150px]">
                  {leader.name}
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-bold text-[#ffd24c] bg-[#ffd24c]/20 px-1.5 py-0.2 rounded border border-[#ffd24c]/40">
                    {leader.wwcdCount} WWCD
                  </span>
                  <span className="text-[11px] font-black text-[#f5c553]">
                    {leader.totalPoints} PTS
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN */}
          <div className="flex-1 min-w-0 flex flex-col justify-between bg-black/65 backdrop-blur-md rounded-xl p-2.5 border border-[#d49b35]/40 shadow-[0_8px_32px_rgba(0,0,0,0.9)]">
            <RecapTableHeader
              mode={mode}
              roundCount={roundCount}
              label={rightTeams.length > 0 ? `RANKS ${leftTeams.length + 1} - ${recapTeams.length}` : 'STANDINGS'}
            />
            <div className="flex-1 flex flex-col justify-between gap-1 mt-1.5 overflow-hidden">
              {rightTeams.map((team, index) =>
                animate ? (
                  <motion.div
                    key={team.teamNo}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: (index + leftTeams.length) * 0.02, duration: 0.25 }}
                    className="flex-1 min-h-0"
                  >
                    <RecapTeamRow team={team} mode={mode} isLeader={false} />
                  </motion.div>
                ) : (
                  <div key={team.teamNo} className="flex-1 min-h-0">
                    <RecapTeamRow team={team} mode={mode} isLeader={false} />
                  </div>
                ),
              )}
            </div>
          </div>
        </div>

        {/* BOTTOM FOOTER */}
        <footer className="flex items-center justify-between border-t border-[#f5c553]/40 pt-2 px-5 bg-black/60 backdrop-blur-md rounded-xl">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-[#f5c553] animate-pulse" />
            <span className="text-[11px] font-black uppercase tracking-wider text-white/90">
              {event.title}
            </span>
          </div>

          {/* Explanatory Legend */}
          <div className="hidden md:flex items-center gap-4 text-[10px] font-semibold text-white/70">
            <span>
              <strong className="text-[#ffd24c]">#P:</strong> Placement
            </span>
            <span>&bull;</span>
            <span>
              <strong className="text-[#2bb0b8]">K:</strong> Kills / Eliminations
            </span>
            <span>&bull;</span>
            <span>
              <strong className="text-[#d49b35]">PTS:</strong> Total Round / Overall Points
            </span>
            <span>&bull;</span>
            <span>
              <strong className="text-[#ffd24c]">WWCD:</strong> Winner Winner Chicken Dinner
            </span>
          </div>

          <div className="text-[11px] font-black tracking-widest text-[#ffd24c] uppercase">
            {event.tagline}
          </div>
        </footer>
      </div>
    </div>
  );
}

/**
 * Table Header depending on current display mode
 */
function RecapTableHeader({
  mode,
  label,
  roundCount,
}: {
  mode: RecapMode;
  label: string;
  roundCount: number;
}) {
  if (mode === 'all') {
    return (
      <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#221812] to-[#140e0a] border-b border-[#d49b35]/40 text-[10px] font-black uppercase tracking-wider text-white/80">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 text-center text-[#ffd24c] shrink-0">#</span>
          <span className="truncate">{label}</span>
        </div>
        <div className="flex items-center gap-2 text-center font-mono shrink-0">
          {Array.from({ length: roundCount }, (_, i) => (
            <span key={i} className="w-16 text-[#ffd24c]/90">
              R{i + 1}
            </span>
          ))}
          <span className="w-10 text-[#ffd24c]">WWCD</span>
          <span className="w-11 text-[#2bb0b8]">KILL</span>
          <span className="w-14 text-right pr-1 text-[#ffd24c]">TOTAL</span>
        </div>
      </div>
    );
  }

  if (mode === 'totals') {
    return (
      <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#221812] to-[#140e0a] border-b border-[#d49b35]/40 text-[10px] font-black uppercase tracking-wider text-white/80">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 text-center text-[#ffd24c] shrink-0">#</span>
          <span className="truncate">{label}</span>
        </div>
        <div className="flex items-center gap-4 text-right font-mono shrink-0">
          <span className="w-14 text-[#ffd24c]">WWCD</span>
          <span className="w-14 text-[#2bb0b8]">ELIMS</span>
          <span className="w-16 text-[#d49b35]">PLACE PTS</span>
          <span className="w-16 text-[#ffd24c]">TOTAL PTS</span>
        </div>
      </div>
    );
  }

  // Single Round Mode (R1, R2, R3, R4)
  const roundNum = mode.slice(1);
  return (
    <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#221812] to-[#140e0a] border-b border-[#d49b35]/40 text-[10px] font-black uppercase tracking-wider text-white/80">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-6 text-center text-[#ffd24c] shrink-0">#</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="flex items-center gap-4 text-right font-mono shrink-0">
        <span className="w-14 text-[#ffd24c]">ROUND #{roundNum}</span>
        <span className="w-14 text-[#2bb0b8]">KILLS</span>
        <span className="w-16 text-[#d49b35]">PLACE PTS</span>
        <span className="w-16 text-[#ffd24c]">ROUND PTS</span>
      </div>
    </div>
  );
}

/**
 * Single Team Row Card
 */
function RecapTeamRow({
  team,
  mode,
  isLeader,
}: {
  team: TeamRecapEntry;
  mode: RecapMode;
  isLeader: boolean;
}) {
  const isTop3 = team.rank <= 3;

  return (
    <div
      className={`flex items-center justify-between px-2.5 py-1 h-full rounded-lg transition-all border ${
        isLeader
          ? 'bg-gradient-to-r from-[#8b1e1e]/90 via-[#2a1710]/95 to-[#1c120c]/95 border-[#ffd24c] shadow-[0_0_15px_rgba(245,197,83,0.35)]'
          : isTop3
            ? 'bg-gradient-to-r from-[#2a1d15]/90 to-[#18120e]/95 border-[#d49b35]/60 hover:border-[#ffd24c]'
            : 'bg-[#18120e]/85 border-[#d49b35]/25 hover:border-[#d49b35]/50'
      }`}
    >
      {/* Left: Rank Badge + Team Name */}
      <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
        <div
          className={`flex items-center justify-center size-6 rounded-md font-black text-xs shrink-0 shadow ${
            isLeader
              ? 'bg-gradient-to-br from-[#ffd24c] via-[#f5c553] to-[#d49b35] text-[#18110a] border border-white'
              : team.rank === 2
                ? 'bg-gradient-to-br from-zinc-200 to-zinc-400 text-black border border-white/40'
                : team.rank === 3
                  ? 'bg-gradient-to-br from-[#d49b35] to-[#8a5d1b] text-white border border-white/20'
                  : team.rank <= 8
                    ? 'bg-[#16252c] text-[#ffd24c] border border-[#d49b35]/30'
                    : 'bg-black/60 text-zinc-400 border border-zinc-800'
          }`}
        >
          #{team.rank}
        </div>

        <div className="flex items-center gap-1.5 min-w-0 truncate">
          <span
            className={`font-black text-xs uppercase tracking-wide truncate max-w-[170px] ${
              isLeader ? 'text-[#ffd24c] drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]' : 'text-white'
            }`}
          >
            {team.name}
          </span>

          {team.wwcdCount > 0 && mode !== 'all' && (
            <span className="text-[8px] font-black uppercase px-1 py-0.2 rounded bg-[#ffd24c] text-[#18110a] shrink-0">
              {team.wwcdCount}W
            </span>
          )}
        </div>
      </div>

      {/* Right Stats Columns */}
      {mode === 'all' && (
        <div className="flex items-center gap-2 text-center font-mono shrink-0">
          {/* R1, R2, R3, R4 Mini Pills */}
          {team.rounds.map((r) => (
            <RoundMiniPill key={r.round} stats={r} />
          ))}

          {/* WWCD Count */}
          <div className="w-10 flex items-center justify-center shrink-0">
            {team.wwcdCount > 0 ? (
              <span className="px-1.5 py-0.5 rounded bg-[#ffd24c]/20 text-[#ffd24c] border border-[#ffd24c]/50 font-black text-[10px]">
                {team.wwcdCount}🍗
              </span>
            ) : (
              <span className="text-zinc-600 text-xs">-</span>
            )}
          </div>

          {/* Total Kills */}
          <span className="w-11 text-xs font-bold text-[#2bb0b8] tabular-nums shrink-0">
            {team.totalEliminations}
          </span>

          {/* Grand Total Points Badge */}
          <div className="w-14 flex justify-end shrink-0">
            <span
              className={`px-2 py-0.5 rounded text-xs font-black tabular-nums shadow-sm border ${
                isLeader
                  ? 'bg-gradient-to-r from-[#ffd24c] to-[#f5c553] text-[#18110a] border-white'
                  : isTop3
                    ? 'bg-[#16252c] text-[#ffd24c] border-[#ffd24c]/50'
                    : 'bg-black/60 text-white border-zinc-700'
              }`}
            >
              {team.totalPoints}
            </span>
          </div>
        </div>
      )}

      {mode === 'totals' && (
        <div className="flex items-center gap-4 text-right font-mono shrink-0">
          <div className="w-14 flex justify-end">
            {team.wwcdCount > 0 ? (
              <span className="px-2 py-0.5 rounded bg-[#ffd24c]/20 text-[#ffd24c] border border-[#ffd24c]/50 font-black text-xs">
                {team.wwcdCount} WWCD
              </span>
            ) : (
              <span className="text-zinc-600 text-xs">0</span>
            )}
          </div>

          <span className="w-14 text-xs font-bold text-[#2bb0b8] tabular-nums">
            {team.totalEliminations}
          </span>

          <span className="w-16 text-xs font-semibold text-[#d49b35] tabular-nums">
            {team.totalPlacementPoints}
          </span>

          <div className="w-16 flex justify-end">
            <span
              className={`px-2 py-0.5 rounded text-xs font-black tabular-nums shadow-sm border ${
                isLeader
                  ? 'bg-gradient-to-r from-[#ffd24c] to-[#f5c553] text-[#18110a] border-white'
                  : isTop3
                    ? 'bg-[#16252c] text-[#ffd24c] border-[#ffd24c]/50'
                    : 'bg-black/60 text-white border-zinc-700'
              }`}
            >
              {team.totalPoints}
            </span>
          </div>
        </div>
      )}

      {mode !== 'all' && mode !== 'totals' && (
        <SingleRoundRowStats team={team} roundNum={Number(mode.slice(1))} isLeader={isLeader} isTop3={isTop3} />
      )}
    </div>
  );
}

/**
 * Mini cell pill for R1, R2, R3, R4 in comprehensive mode
 */
function RoundMiniPill({ stats }: { stats: RoundStats }) {
  if (!stats.played) {
    return (
      <div className="w-16 h-7 flex items-center justify-center rounded bg-black/35 border border-zinc-800 text-zinc-600 text-[10px]">
        -
      </div>
    );
  }

  const isWWCD = stats.placement === 1;

  return (
    <div
      className={`w-16 h-7 px-1 flex flex-col justify-center rounded border transition-all ${
        isWWCD
          ? 'bg-gradient-to-r from-[#8a681c]/50 to-[#5a3e0f]/50 border-[#ffd24c] shadow-[0_0_8px_rgba(245,197,83,0.3)]'
          : stats.placement && stats.placement <= 3
            ? 'bg-black/55 border-[#d49b35]/40'
            : 'bg-black/40 border-zinc-800/80'
      }`}
    >
      <div className="flex items-center justify-between text-[9px] leading-tight">
        <span
          className={`font-black ${
            isWWCD
              ? 'text-[#ffd24c]'
              : stats.placement && stats.placement <= 3
                ? 'text-white'
                : 'text-zinc-400'
          }`}
        >
          {isWWCD ? '👑 #1' : stats.placement ? `#${stats.placement}` : '-'}
        </span>
        <span className="text-[#2bb0b8] font-bold">{stats.kills}k</span>
      </div>
      <div className="flex items-center justify-between mt-0.2 text-[10px] font-mono leading-none">
        <span className="text-[8px] text-zinc-500 uppercase">PTS</span>
        <span className={`font-black ${isWWCD ? 'text-[#ffd24c]' : 'text-white/90'}`}>
          {stats.totalPoints}
        </span>
      </div>
    </div>
  );
}

/**
 * Detail row when focusing on one specific round
 */
function SingleRoundRowStats({
  team,
  roundNum,
  isLeader,
  isTop3,
}: {
  team: TeamRecapEntry;
  roundNum: number;
  isLeader: boolean;
  isTop3: boolean;
}) {
  const round = team.rounds[roundNum - 1];

  if (!round || !round.played) {
    return (
      <div className="flex items-center gap-4 text-right font-mono text-zinc-600 text-xs">
        <span className="w-14">-</span>
        <span className="w-14">-</span>
        <span className="w-16">-</span>
        <span className="w-16">-</span>
      </div>
    );
  }

  const isWWCD = round.placement === 1;

  return (
    <div className="flex items-center gap-4 text-right font-mono shrink-0">
      <div className="w-14 flex justify-end">
        <span
          className={`px-1.5 py-0.5 rounded text-[11px] font-black ${
            isWWCD
              ? 'bg-[#ffd24c] text-[#18110a] shadow'
              : round.placement && round.placement <= 3
                ? 'bg-zinc-300 text-black'
                : 'bg-black/60 text-white'
          }`}
        >
          {isWWCD ? 'WWCD' : round.placement ? `#${round.placement}` : '-'}
        </span>
      </div>

      <span className="w-14 text-xs font-bold text-[#2bb0b8] tabular-nums">
        {round.kills}
      </span>

      <span className="w-16 text-xs font-semibold text-[#d49b35] tabular-nums">
        {round.placementPoints}
      </span>

      <div className="w-16 flex justify-end">
        <span
          className={`px-2 py-0.5 rounded text-xs font-black tabular-nums shadow-sm border ${
            isLeader
              ? 'bg-gradient-to-r from-[#ffd24c] to-[#f5c553] text-[#18110a] border-white'
              : isTop3
                ? 'bg-[#16252c] text-[#ffd24c] border-[#ffd24c]/50'
                : 'bg-black/60 text-white border-zinc-700'
          }`}
        >
          {round.totalPoints}
        </span>
      </div>
    </div>
  );
}
