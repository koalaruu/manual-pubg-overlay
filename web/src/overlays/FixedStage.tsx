import { useEffect, useState, type ReactNode } from 'react';

const WIDTH = 1920;
const HEIGHT = 1080;

function fit() {
  const { innerWidth, innerHeight } = window;
  const scale = Math.min(innerWidth / WIDTH, innerHeight / HEIGHT);
  return {
    scale,
    left: (innerWidth - WIDTH * scale) / 2,
    top: (innerHeight - HEIGHT * scale) / 2,
  };
}

/** Lays out at 1920 x 1080 and scales the result, so every window size looks like OBS. */
export function FixedStage({ children }: { children: ReactNode }) {
  const [{ scale, left, top }, setFit] = useState(fit);
  useEffect(() => {
    const update = () => setFit(fit());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return (
    <div
      className="absolute origin-top-left"
      style={{ width: WIDTH, height: HEIGHT, left, top, transform: `scale(${scale})` }}
    >
      {children}
    </div>
  );
}
