import type { CSSProperties } from 'react';

/** The gradient shows when data/images/postgame-bg.jpg does not exist. */
export const STAGE_STYLE: CSSProperties = {
  backgroundImage:
    "url('/images/postgame-bg.jpg'), radial-gradient(ellipse at 50% 70%, #5a3d17 0%, #241a10 45%, #0b0806 100%)",
};
