import React, { useEffect, useState } from 'react';

interface FpsCounterProps {
  phase: string;
  forceLandscape: boolean;
}

export const FpsCounter: React.FC<FpsCounterProps> = ({ phase, forceLandscape }) => {
  const [fps, setFps] = useState(60);

  useEffect(() => {
    let frameCount = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      frameCount++;
      const elapsed = now - lastTime;
      if (elapsed >= 400) {
        setFps(Math.round((frameCount * 1000) / elapsed));
        frameCount = 0;
        lastTime = now;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const fpsColor =
    fps >= 50
      ? 'text-emerald-400'
      : fps >= 30
        ? 'text-amber-400'
        : 'text-rose-400';

  const dotColor =
    fps >= 50
      ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
      : fps >= 30
        ? 'bg-amber-400 shadow-[0_0_6px_#fbbf24]'
        : 'bg-rose-400 shadow-[0_0_6px_#f87171]';

  const posClass =
    phase === 'PLAYING'
      ? forceLandscape
        ? 'top-10 left-2'
        : 'top-13 left-1.5 sm:top-16 sm:left-3'
      : 'top-2 left-2 sm:top-3 sm:left-3';

  return (
    <div
      className={`fixed ${posClass} z-30 pointer-events-none select-none flex items-center gap-1.5 px-2 py-0.5 bg-slate-950/85 border border-slate-700/80 clip-chamfer-sm backdrop-blur-xs shadow-[2px_2px_0px_#020617]`}
      title="Текущая частота кадров (FPS)"
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor} transition-colors duration-200`} />
      <span className="font-display text-[9px] text-slate-400 tracking-wider">FPS</span>
      <span className={`font-mono font-extrabold text-[10px] sm:text-xs ${fpsColor} transition-colors duration-200`}>
        {fps}
      </span>
    </div>
  );
};
