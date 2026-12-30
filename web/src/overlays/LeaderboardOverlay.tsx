import { motion } from 'motion/react';
import { SQUAD_SIZE, type AppState, type Team } from '../../../shared/types.ts';

const COLUMNS = 'grid grid-cols-[38px_1fr_52px_44px_54px] items-center';

export function LeaderboardOverlay({ state, animate = true }: { state: AppState; animate?: boolean }) {
  const { event, match, standings } = state;
  const overall = event.leaderboardPoints === 'overall';
  const kills = new Map(match.teams.map((t) => [t.teamNo, t.kills]));
  const teams = overall ? standings : match.teams;
  // 25 teams have to fit on a 1080p screen.
  const rowHeight = teams.length > 20 ? 34 : 40;

  return (
    <div className="absolute top-6 right-6 w-[400px] overflow-hidden rounded-lg border border-[#d49b35]/60 bg-[#120d09]/90 font-sans text-white shadow-[0_10px_30px_rgba(0,0,0,0.6)] select-none">
      <div className="flex items-center justify-between bg-gradient-to-r from-[#f5c553] to-[#d49b35] px-3 py-1.5 text-[#18110a]">
        <span className="truncate text-sm font-black uppercase tracking-wide">{event.title}</span>
        <span className="ml-3 shrink-0 text-xs font-bold uppercase">{match.matchId ?? 'STANDBY'}</span>
      </div>
      <div className={`${COLUMNS} h-6 bg-black/50 text-[10px] font-bold uppercase tracking-wider text-[#d49b35]`}>
        <span className="text-center">#</span>
        <span>Team</span>
        <span className="text-center">Alive</span>
        <span className="text-center">Elim</span>
        <span className="text-center">{overall ? 'Total' : 'Pts'}</span>
      </div>
      {teams.map((team) => (
        <motion.div
          key={team.teamNo}
          layout={animate ? 'position' : false}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          style={{ height: rowHeight }}
          className={`${COLUMNS} border-t border-white/5 ${team.isEliminated ? 'bg-black/60' : ''}`}
        >
          <span
            className={`text-center text-sm font-black tabular-nums ${
              team.rank <= 3 ? 'text-[#ffd24c]' : 'text-white/70'
            }`}
          >
            {team.rank}
          </span>
          <span className={`flex min-w-0 items-center gap-2 ${team.isEliminated ? 'opacity-45' : ''}`}>
            {team.logoUrl && <img src={team.logoUrl} alt="" className="size-6 shrink-0 object-contain" />}
            <span className="truncate text-sm font-bold uppercase">{team.name}</span>
          </span>
          <AliveBars team={team} />
          <span className="text-center text-sm font-bold tabular-nums">{kills.get(team.teamNo)}</span>
          <span className="text-center text-base font-black tabular-nums text-[#ffd24c]">{team.totalPoints}</span>
        </motion.div>
      ))}
    </div>
  );
}

function AliveBars({ team }: { team: Team }) {
  if (team.isEliminated) {
    return <span className="text-center text-[10px] font-black text-[#e06a5a]">OUT</span>;
  }
  return (
    <span className="flex justify-center gap-[3px]">
      {Array.from({ length: SQUAD_SIZE }, (_, i) => (
        <span key={i} className={`h-4 w-[5px] rounded-[1px] ${i < team.aliveCount ? 'bg-[#2bb0b8]' : 'bg-white/15'}`} />
      ))}
    </span>
  );
}
