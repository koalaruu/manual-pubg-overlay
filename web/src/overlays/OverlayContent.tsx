import type { AppState, OverlayId } from '../../../shared/types.ts';
import { LeaderboardOverlay } from './LeaderboardOverlay.tsx';
import { PostgameOverlay, type PostgameMode } from './PostgameOverlay.tsx';
import { RecapOverlay, type RecapMode } from './RecapOverlay.tsx';
import { Top4Overlay } from './Top4Overlay.tsx';
import { WwcdOverlay } from './WwcdOverlay.tsx';

/** The picture of one overlay, the same in OBS and in the PNG export. */
export function OverlayContent(props: {
  id: OverlayId;
  state: AppState;
  postgameMode?: PostgameMode;
  recapMode?: RecapMode;
  className?: string;
  animate?: boolean;
}) {
  const { id, state, className, animate } = props;
  const { event, match, standings } = state;
  switch (id) {
    case 'leaderboard':
      return <LeaderboardOverlay state={state} animate={animate} />;
    case 'top4':
      return <Top4Overlay match={match} />;
    case 'postgame':
      return <PostgameOverlay event={event} match={match} standings={standings} mode={props.postgameMode} className={className} animate={animate} />;
    case 'recap':
      return <RecapOverlay state={state} mode={props.recapMode} className={className} animate={animate} />;
    case 'wwcd':
      return <WwcdOverlay event={event} match={match} className={className} />;
    case 'elimination':
      return null;
  }
}
