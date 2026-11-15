import { useEffect, useState } from 'react';
import { telemetry } from '@devvit/analytics/client/reddit';
import { requestExpandedMode } from '@devvit/web/client';
import { generateDailyRoute, type DailySummaryResponse } from '../../shared/engine/index.ts';
import { soundEngine } from '../audio/soundEngine.ts';
import { ExteriorViewport } from './ExteriorViewport.tsx';
import { GameCab } from './GameCab.tsx';

function getTodayUtcId(): string {
  return new Date().toISOString().slice(0, 10);
}

export function InlineSplashCard() {
  const [standaloneExpanded, setStandaloneExpanded] = useState(false);
  const [summary, setSummary] = useState<DailySummaryResponse | null>(null);
  const route = generateDailyRoute(getTodayUtcId());

  useEffect(() => {
    void telemetry.appReady().catch(() => {
      // Standalone Vite preview has no Devvit backend
    });
    let active = true;
    fetch(`/api/daily/summary?routeId=${encodeURIComponent(route.routeId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DailySummaryResponse | null) => {
        if (active && data) {
          setSummary(data);
        }
      })
      .catch(() => {
        // Standalone Vite preview has no Devvit backend
      });
    return () => {
      active = false;
    };
  }, [route.routeId]);

  if (standaloneExpanded) {
    return <GameCab initialRouteId={route.routeId} />;
  }

  const handleLaunch = (event: React.MouseEvent<HTMLButtonElement>) => {
    soundEngine.init();
    soundEngine.horn();
    void telemetry
      .interaction({
        action: 'launch_cab',
        actionDetails: summary?.alreadyPlayedOfficial ? 'practice_or_review' : 'daily',
      })
      .catch(() => {});
    try {
      requestExpandedMode(event.nativeEvent, 'game');
    } catch {
      // Fallback for standalone local browser preview outside Reddit WebView
      setStandaloneExpanded(true);
    }
  };

  return (
    <div className="bg-halftone-dark flex h-full min-h-[480px] w-full items-center justify-center p-2">
      <div className="relative flex h-[492px] w-full max-w-[460px] flex-col overflow-hidden border-4 border-[#0b0b10] bg-[#171a24] shadow-[8px_8px_0_#000]">
        <div className="flex items-center justify-between border-b-4 border-[#0b0b10] bg-[#0b0b10] px-3 py-2 text-white">
          <span className="-skew-x-6 bg-amber-400 px-2 py-0.5 text-[10px] font-black tracking-wider text-[#0b0b10]">
            DAILY ROUTE #{route.routeNumber}
          </span>
          <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-widest text-slate-300">
            {summary && summary.streak > 0 && (
              <span className="bg-rose-600 px-1.5 py-0.5 text-[9.5px] font-black text-white">
                {summary.streak}D STREAK
              </span>
            )}
            <span>6 STOPS • 5 SEATS</span>
          </div>
        </div>

        <div className="relative h-[184px] shrink-0 border-b-4 border-[#0b0b10] bg-[#190910]">
          <ExteriorViewport cruising />
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/30 px-4 text-center">
            <h1 className="font-comic-display text-4xl leading-none tracking-wider text-[#f3ede0] drop-shadow-[4px_4px_0_#e11d48]">
              DILEMMA EXPRESS
            </h1>
            <p className="mt-1.5 bg-[#0b0b10]/85 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-amber-300">
              {route.modifier.name}
            </p>
          </div>
        </div>

        <div className="bg-newsprint flex flex-1 flex-col justify-between p-4 text-center">
          <div className="space-y-2">
            <div className="font-comic-display text-lg tracking-wide text-[#0b0b10] uppercase">
              ROUTE #{route.routeNumber} READY
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-black text-[#0b0b10]">
              <span className="border-2 border-[#0b0b10] bg-white px-2 py-0.5">
                {route.modifier.startingScans} Scans
              </span>
              <span className="border-2 border-[#0b0b10] bg-white px-2 py-0.5">
                5 Seats
              </span>
              <span className="border-2 border-[#0b0b10] bg-white px-2 py-0.5">
                60% Fuel
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunch}
            className="comic-shadow-md font-comic-display mx-auto w-full max-w-[300px] border-[3px] border-[#0b0b10] bg-rose-600 py-3 text-xl tracking-wider text-white uppercase transition-transform hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
          >
            {summary?.alreadyPlayedOfficial ? 'PRACTICE / REVIEW' : 'PLAY'}
          </button>

          <div className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
            {summary && summary.totalRuns > 0
              ? `${summary.survivalRate}% SURVIVAL • ${summary.totalRuns} RUNS TODAY`
              : 'DAILY RUN • ~60S'}
          </div>
        </div>
      </div>
    </div>
  );
}
