import { AnimatePresence, motion } from 'motion/react';
import type { OverlayId } from '../../../shared/types.ts';
import { useLive } from '../lib/live.ts';
import { EliminationPopup } from './EliminationPopup.tsx';
import { FixedStage } from './FixedStage.tsx';
import { OverlayContent } from './OverlayContent.tsx';
import type { RecapMode } from './RecapOverlay.tsx';

/** These cover the whole picture, the others sit on top of the game. */
const FULL_SCREEN: OverlayId[] = ['postgame', 'recap', 'wwcd'];

/** An OBS browser source. `?mode=` picks the postgame or recap view. */
export function OverlayPage({ id }: { id: OverlayId }) {
  const state = useLive((s) => s.state);
  if (!state) return null;

  const mode = new URLSearchParams(window.location.search).get('mode') ?? '';
  const recapMode = /^(all|totals|r[1-6])$/.test(mode) ? (mode as RecapMode) : 'all';

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <AnimatePresence>
        {state.overlays[id] && (
          <motion.div
            key={id}
            className={`absolute inset-0 ${FULL_SCREEN.includes(id) ? 'bg-black' : ''}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <FixedStage>
              <OverlayContent
                id={id}
                state={state}
                postgameMode={mode === 'series' ? 'series' : 'match'}
                recapMode={recapMode}
              />
            </FixedStage>
          </motion.div>
        )}
      </AnimatePresence>
      {(id === 'leaderboard' || id === 'elimination') && (
        <FixedStage>
          <EliminationPopup label={state.event.organizer || state.event.title} />
        </FixedStage>
      )}
    </div>
  );
}
