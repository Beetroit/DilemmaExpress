import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  advanceTransit,
  applyScan,
  canBoardStop,
  computeFinalSummary,
  createRunState,
  generateDailyRoute,
  getCurrentStop,
  resolveStationChoice,
  type DailyRoute,
  type DecisionChoice,
  type RunState,
  type ScanMode,
  type ScanResult,
} from '../../shared/engine/index.ts';
import { soundEngine } from '../audio/soundEngine.ts';
import { ComicPortrait } from './ComicPortrait.tsx';
import { ExteriorViewport } from './ExteriorViewport.tsx';

interface GameCabProps {
  initialRouteId?: string;
}

interface BannerState {
  title: string;
  description: string;
  tone: 'good' | 'warn' | 'danger' | 'cure';
}

function getTodayUtcId(): string {
  return new Date().toISOString().slice(0, 10);
}

export function GameCab({ initialRouteId }: GameCabProps) {
  const [routeId, setRouteId] = useState<string>(() => initialRouteId ?? getTodayUtcId());
  const [route, setRoute] = useState<DailyRoute>(() => generateDailyRoute(initialRouteId ?? getTodayUtcId()));
  const [runState, setRunState] = useState<RunState>(() => createRunState(generateDailyRoute(initialRouteId ?? getTodayUtcId())));

  const [beat, setBeat] = useState<'IDLE' | 'APPROACH' | 'LOCK' | 'BANNER'>('IDLE');
  const [timeLeft, setTimeLeft] = useState<number>(4.0);
  const [scannedMode, setScannedMode] = useState<ScanMode | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [shaking, setShaking] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const lastWholeSecRef = useRef<number>(5);
  const runStateRef = useRef<RunState>(runState);
  const scannedModeRef = useRef<ScanMode | null>(scannedMode);

  useEffect(() => {
    runStateRef.current = runState;
  }, [runState]);

  useEffect(() => {
    scannedModeRef.current = scannedMode;
  }, [scannedMode]);

  // Try fetching canonical server route when running inside Devvit Web; fall back silently to local deterministic generator
  useEffect(() => {
    let active = true;
    const localRoute = generateDailyRoute(routeId);
    setRoute(localRoute);
    setRunState(createRunState(localRoute));
    setBeat('IDLE');
    setBanner(null);
    setScannedMode(null);
    setScanResult(null);

    fetch(`/api/route/daily?routeId=${encodeURIComponent(routeId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { route?: DailyRoute } | null) => {
        if (!active || !data?.route) return;
        setRoute(data.route);
        setRunState(createRunState(data.route));
      })
      .catch(() => {
        // Standalone Vite browser mode uses deterministic local route
      });

    return () => {
      active = false;
    };
  }, [routeId]);

  const currentStop = getCurrentStop(runState);

  const startStationApproach = useCallback((targetState: RunState) => {
    setScannedMode(null);
    setScanResult(null);
    setBanner(null);
    setRunState({ ...targetState, status: 'APPROACH' });
    setTimeLeft(targetState.route.modifier.approachSeconds);
    lastWholeSecRef.current = Math.ceil(targetState.route.modifier.approachSeconds);
    setBeat('APPROACH');
    soundEngine.brake();
  }, []);

  const handleStartRun = () => {
    soundEngine.init();
    soundEngine.horn();
    const fresh = createRunState(route);
    setCopiedShare(false);
    startStationApproach(fresh);
  };

  const handlePracticeShuffle = () => {
    const randomSeed = `PRACTICE-${Math.floor(1000 + Math.random() * 9000)}`;
    setRouteId(randomSeed);
  };

  const handleResetDaily = () => {
    setRouteId(getTodayUtcId());
  };

  const handleDecision = useCallback(
    (choice: DecisionChoice) => {
      if (beat !== 'APPROACH' && beat !== 'LOCK') return;

      if (choice === 'BOARD') {
        soundEngine.boardDoor();
      } else {
        soundEngine.horn();
      }

      const resolved = resolveStationChoice(
        runStateRef.current,
        choice,
        scannedModeRef.current,
      );

      if (resolved.triggerShake) {
        soundEngine.outbreak();
        setShaking(true);
        window.setTimeout(() => setShaking(false), 380);
      }

      setRunState(resolved.nextState);
      setBeat('BANNER');
      setBanner({
        title: resolved.title,
        description: resolved.description,
        tone: resolved.tone,
      });

      window.setTimeout(() => {
        const transit = advanceTransit(resolved.nextState);
        if (transit.midEventBanner) {
          setBanner(transit.midEventBanner);
          setRunState(transit.nextState);
          if (transit.midEventBanner.tone === 'danger') {
            soundEngine.outbreak();
            setShaking(true);
            window.setTimeout(() => setShaking(false), 380);
          }

          window.setTimeout(() => {
            if (
              transit.nextState.status === 'VICTORY' ||
              transit.nextState.status === 'FAILED_FUEL' ||
              transit.nextState.status === 'FAILED_HULL'
            ) {
              setBanner(null);
              setBeat('IDLE');
            } else {
              startStationApproach(transit.nextState);
            }
          }, 1900);
          return;
        }

        if (
          transit.nextState.status === 'VICTORY' ||
          transit.nextState.status === 'FAILED_FUEL' ||
          transit.nextState.status === 'FAILED_HULL'
        ) {
          setBanner(null);
          setRunState(transit.nextState);
          setBeat('IDLE');
        } else {
          startStationApproach(transit.nextState);
        }
      }, 2000);
    },
    [beat, startStationApproach],
  );

  // 2-Beat Clock Loop
  useEffect(() => {
    if (beat !== 'APPROACH' && beat !== 'LOCK') return;

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = prev - 0.05;
        if (beat === 'APPROACH' && next <= 0) {
          const lockDuration = runStateRef.current.route.modifier.lockSeconds;
          soundEngine.phaseAlert();
          lastWholeSecRef.current = Math.ceil(lockDuration);
          setBeat('LOCK');
          setRunState((s) => ({ ...s, status: 'LOCK' }));
          return lockDuration;
        }

        if (beat === 'LOCK') {
          const ceilSec = Math.ceil(next);
          if (ceilSec < lastWholeSecRef.current && ceilSec > 0) {
            lastWholeSecRef.current = ceilSec;
            soundEngine.tick(ceilSec <= 2);
          }
          if (next <= 0) {
            window.clearInterval(interval);
            handleDecision('TIMEOUT');
            return 0;
          }
        }

        return next;
      });
    }, 50);

    return () => window.clearInterval(interval);
  }, [beat, handleDecision]);

  const handleScan = (mode: ScanMode) => {
    if ((beat !== 'APPROACH' && beat !== 'LOCK') || scannedMode !== null) return;
    const applied = applyScan(runState, mode);
    if (!applied) return;

    soundEngine.scan(mode === 'BIO');
    setRunState(applied.nextState);
    setScannedMode(mode);
    setScanResult(applied.result);
    setTimeLeft((t) => Math.max(0.8, t - 1.0));
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  // Expand passengers into 5 seat cells so 2-seat families visibly claim 2 seats
  const seatCells = useMemo(() => {
    const cells: Array<{ label: string; filled: boolean; family: boolean }> = [];
    for (const p of runState.passengers) {
      for (let i = 0; i < p.seatsRequired; i++) {
        cells.push({
          label: i === 0 ? p.seatCode : 'FAM',
          filled: true,
          family: p.seatsRequired === 2,
        });
      }
    }
    while (cells.length < runState.maxSeats) {
      cells.push({ label: 'OPEN', filled: false, family: false });
    }
    return cells.slice(0, runState.maxSeats);
  }, [runState.passengers, runState.maxSeats]);

  const totalPhaseDuration =
    beat === 'APPROACH' ? route.modifier.approachSeconds : route.modifier.lockSeconds;
  const clockPct = Math.max(0, Math.min(100, (timeLeft / totalPhaseDuration) * 100));
  const canAct = beat === 'APPROACH' || beat === 'LOCK';
  const canBoard =
    canAct && currentStop !== null && canBoardStop(runState, currentStop);
  const canScan = canAct && runState.scansLeft > 0 && scannedMode === null;

  const isGameOver =
    runState.status === 'VICTORY' ||
    runState.status === 'FAILED_FUEL' ||
    runState.status === 'FAILED_HULL';
  const summary = useMemo(() => computeFinalSummary(runState), [runState]);

  const copyShareManifest = () => {
    const text = `DILEMMA EXPRESS | Route #${route.routeNumber} (${route.routeId})\nSaved: ${runState.seatsUsed}/5 | Humanity: ${runState.humanity} | ${summary.rankTitle}\n${summary.shareGrid}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedShare(true);
    }
  };

  return (
    <div className="bg-halftone-dark flex min-h-[100dvh] w-full items-center justify-center p-2 sm:p-4">
      <div
        className={`relative flex h-[min(760px,calc(100dvh-16px))] w-full max-w-[420px] flex-col overflow-hidden border-4 border-[#0b0b10] bg-[#171a24] shadow-[10px_10px_0_#000] ${
          shaking ? 'animate-comic-shake' : ''
        }`}
      >
        {/* TOP HUD */}
        <header className="flex flex-col gap-1.5 border-b-4 border-[#0b0b10] bg-[#0b0b10] px-2.5 py-2 text-white">
          <div className="grid grid-cols-4 gap-1.5">
            <div className="-skew-x-6 border-2 border-black bg-[#232838] px-1.5 py-1">
              <div className="skew-x-6 text-[8.5px] font-extrabold tracking-wider text-slate-400">STOP</div>
              <div className="skew-x-6 text-xs font-black text-amber-400">
                {Math.min(runState.stopIndex + 1, route.stops.length)}/{route.stops.length}
              </div>
            </div>
            <div className="-skew-x-6 border-2 border-black bg-[#232838] px-1.5 py-1">
              <div className="skew-x-6 text-[8.5px] font-extrabold tracking-wider text-slate-400">FUEL</div>
              <div
                className={`skew-x-6 text-xs font-black ${
                  runState.fuel <= 20 ? 'animate-pulse-urgent text-rose-500' : 'text-amber-400'
                }`}
              >
                {runState.fuel}%
              </div>
            </div>
            <div className="-skew-x-6 border-2 border-black bg-[#232838] px-1.5 py-1">
              <div className="skew-x-6 text-[8.5px] font-extrabold tracking-wider text-slate-400">HULL</div>
              <div
                className={`skew-x-6 text-xs font-black ${
                  runState.hull <= 30 ? 'animate-pulse-urgent text-rose-500' : 'text-sky-400'
                }`}
              >
                {runState.hull}%
              </div>
            </div>
            <div className="-skew-x-6 border-2 border-black bg-[#232838] px-1.5 py-1">
              <div className="skew-x-6 text-[8.5px] font-extrabold tracking-wider text-slate-400">HUMANITY</div>
              <div className="skew-x-6 text-xs font-black text-emerald-400">{runState.humanity}</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-black tracking-widest text-slate-400">CABIN</span>
            <div className="grid flex-1 grid-cols-5 gap-1">
              {seatCells.map((cell, idx) => (
                <div
                  key={idx}
                  className={`flex h-5 items-center justify-center border-2 text-[9px] font-black tracking-wide ${
                    cell.filled
                      ? cell.family
                        ? 'border-black bg-amber-400 text-[#0b0b10]'
                        : 'border-black bg-emerald-500 text-[#0b0b10]'
                      : 'border-[#30374c] bg-[#141720] text-slate-500'
                  }`}
                >
                  {cell.label}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute SFX' : 'Mute SFX'}
              className="border-2 border-[#30374c] bg-[#141720] px-1.5 py-0.5 text-[9px] font-black text-slate-300 hover:border-amber-400"
            >
              {muted ? 'MUTE' : 'SFX'}
            </button>
          </div>
        </header>

        {/* COMIC EXTERIOR WINDOW + STAGE */}
        <div className="relative h-[182px] shrink-0 overflow-hidden border-b-4 border-[#0b0b10] bg-[#190910]">
          <ExteriorViewport cruising={!canAct} />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 88%, rgba(254,240,138,0.24) 0%, rgba(245,158,11,0.08) 45%, rgba(11,11,16,0.58) 85%)',
            }}
          />

          <div className="comic-shadow-sm absolute top-2 left-2 border-2 border-[#0b0b10] bg-amber-400 px-2 py-0.5 text-[10px] font-black tracking-wide text-[#0b0b10] uppercase">
            ROUTE #{route.routeNumber}
          </div>
          <div className="comic-shadow-sm absolute top-2 right-2 border-2 border-[#0b0b10] bg-cyan-400 px-2 py-0.5 text-[10px] font-black text-[#0b0b10]">
            {runState.scansLeft} {runState.scansLeft === 1 ? 'SCAN' : 'SCANS'}
          </div>

          {currentStop && canAct && (
            <div className="absolute bottom-0 left-1/2 h-[152px] w-[148px] -translate-x-1/2 transition-all duration-200">
              <ComicPortrait
                visuals={currentStop.visuals}
                tell={currentStop.truth.tell}
                isInfected={currentStop.truth.isInfected}
                bioRevealed={scannedMode === 'BIO'}
                cargoRevealed={scannedMode === 'CARGO'}
              />
              {scannedMode !== null && (
                <div className="pointer-events-none absolute inset-1 border-2 border-cyan-400 bg-cyan-400/15" />
              )}
            </div>
          )}
        </div>

        {/* 2-BEAT FUSE BAR */}
        <div className="relative h-6 shrink-0 border-b-4 border-[#0b0b10] bg-[#0b0b10]">
          <div
            className={`h-full transition-[width] duration-75 linear ${
              beat === 'LOCK' ? 'bg-rose-600' : 'bg-amber-500'
            }`}
            style={{ width: canAct ? `${clockPct}%` : '100%' }}
          />
          <div className="absolute inset-0 flex items-center justify-between px-2.5 text-[11px] font-black tracking-wider text-white drop-shadow-[1px_1px_0_#000]">
            <span>
              {beat === 'APPROACH'
                ? 'BEAT 1: OBSERVE'
                : beat === 'LOCK'
                  ? 'BEAT 2: HORDE CLOSING!'
                  : route.modifier.name}
            </span>
            <span>{canAct ? `${Math.max(0, timeLeft).toFixed(1)}s` : '--'}</span>
          </div>
        </div>

        {/* NEWSPRINT DOSSIER CARD */}
        <div className="bg-newsprint flex flex-1 flex-col gap-2 overflow-y-auto px-3 py-2.5">
          {currentStop && canAct ? (
            <>
              <div className="flex items-center justify-between border-b-[3px] border-[#0b0b10] pb-1">
                <div className="flex flex-col">
                  <span className="font-comic-display text-lg leading-tight tracking-wide text-[#0b0b10] uppercase">
                    {currentStop.name}
                  </span>
                  <span className="text-[10px] font-extrabold text-slate-600">
                    {currentStop.nationalityLabel}
                    {currentStop.seatsRequired === 2 ? ' • REQUIRES 2 SEATS' : ''}
                  </span>
                </div>
                <span className="-skew-x-6 bg-[#0b0b10] px-2 py-0.5 text-[10px] font-extrabold text-[#f3ede0] uppercase">
                  {currentStop.role}
                </span>
              </div>

              <div className="comic-shadow-md border-2 border-[#0b0b10] bg-white px-2.5 py-2 text-[12.5px] leading-snug font-bold text-[#0b0b10]">
                {currentStop.plea}
              </div>

              <div className="flex flex-col gap-1.5">
                {scanResult && (
                  <div
                    className={`border-2 px-2 py-1.5 text-[11.5px] font-extrabold ${
                      scanResult.ok
                        ? 'border-emerald-800 bg-emerald-100 text-emerald-950'
                        : 'border-rose-900 bg-rose-100 text-rose-950'
                    }`}
                  >
                    <span className="uppercase">[{scanResult.summary}]</span> {scanResult.detail}
                  </div>
                )}
                {currentStop.truth.clues.map((clue, i) => (
                  <div
                    key={i}
                    className="border-2 border-[#0b0b10] bg-[#dfd5c0] px-2 py-1 text-[11.5px] font-bold text-[#0b0b10]"
                  >
                    • {clue}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-center text-xs font-extrabold text-slate-600">
              Locomotive roaring through Sector 9...
            </div>
          )}
        </div>

        {/* TACTICAL CONTROLS */}
        <div className="flex shrink-0 flex-col gap-1.5 border-t-4 border-[#0b0b10] bg-[#171a24] p-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canScan}
              onClick={() => handleScan('BIO')}
              className="comic-shadow-sm border-2 border-black bg-slate-800 py-1.5 text-[10.5px] font-black tracking-wide text-sky-100 uppercase active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-35 disabled:shadow-none"
            >
              Bio-Scan (-1.0s)
            </button>
            <button
              type="button"
              disabled={!canScan}
              onClick={() => handleScan('CARGO')}
              className="comic-shadow-sm border-2 border-black bg-slate-800 py-1.5 text-[10.5px] font-black tracking-wide text-sky-100 uppercase active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-35 disabled:shadow-none"
            >
              Check Bag (-1.0s)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!canAct}
              onClick={() => handleDecision('LEAVE')}
              className="comic-shadow-md flex flex-col items-center border-[3px] border-[#0b0b10] bg-rose-600 py-2 text-white uppercase active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-35 disabled:shadow-none"
            >
              <span className="font-comic-display text-base tracking-wider">FULL THROTTLE</span>
              <span className="text-[9.5px] font-bold opacity-90">Leave Behind</span>
            </button>
            <button
              type="button"
              disabled={!canBoard}
              onClick={() => handleDecision('BOARD')}
              className="comic-shadow-md flex flex-col items-center border-[3px] border-[#0b0b10] bg-emerald-600 py-2 text-white uppercase active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-35 disabled:shadow-none"
            >
              <span className="font-comic-display text-base tracking-wider">BOARD CABIN</span>
              <span className="text-[9.5px] font-bold opacity-90">
                {currentStop && !canBoardStop(runState, currentStop)
                  ? `Need ${currentStop.seatsRequired} Seats!`
                  : currentStop?.seatsRequired === 2
                    ? 'Take Both (2 Seats)'
                    : 'Open Doors'}
              </span>
            </button>
          </div>
        </div>

        {/* CONSEQUENCE BANNER */}
        {beat === 'BANNER' && banner && (
          <div className="comic-shadow-lg absolute top-[42%] right-3.5 left-3.5 z-20 -translate-y-1/2 -rotate-1 border-4 border-[#0b0b10] bg-[#f3ede0] p-3 text-center">
            <div
              className={`font-comic-display mb-1 text-lg tracking-wider ${
                banner.tone === 'danger'
                  ? 'text-rose-600'
                  : banner.tone === 'cure'
                    ? 'text-sky-700'
                    : banner.tone === 'warn'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
              }`}
            >
              {banner.title}
            </div>
            <div className="text-xs leading-snug font-bold text-[#0b0b10]">{banner.description}</div>
          </div>
        )}

        {/* START MODAL */}
        {runState.status === 'READY' && beat === 'IDLE' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#0b0b10]/95 p-5 text-center text-white">
            <div className="-skew-x-6 border-2 border-black bg-amber-400 px-3 py-0.5 text-[10.5px] font-black tracking-wider text-[#0b0b10]">
              ROUTE #{route.routeNumber} • {route.modifier.name}
            </div>
            <h1 className="font-comic-display text-4xl leading-none tracking-wider text-[#f3ede0] drop-shadow-[4px_4px_0_#e11d48]">
              DILEMMA
              <br />
              EXPRESS
            </h1>
            <p className="max-w-[300px] text-xs leading-relaxed text-slate-300">
              {route.modifier.description}
              <br />
              Watch their eyes, manage <strong>5 seats</strong> & <strong>Fuel</strong>, and spend scans wisely.
            </p>
            <button
              type="button"
              onClick={handleStartRun}
              className="comic-shadow-md font-comic-display border-[3px] border-white bg-rose-600 px-7 py-2.5 text-lg tracking-wider text-white uppercase active:translate-x-0.5 active:translate-y-0.5"
            >
              PULL THE LEVER
            </button>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handlePracticeShuffle}
                className="border border-slate-600 bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:border-amber-400"
              >
                New Practice Seed
              </button>
              {routeId.startsWith('PRACTICE-') && (
                <button
                  type="button"
                  onClick={handleResetDaily}
                  className="border border-slate-600 bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-amber-300 hover:border-amber-400"
                >
                  Back to Today’s Daily
                </button>
              )}
            </div>
          </div>
        )}

        {/* END OF RUN MODAL */}
        {isGameOver && beat === 'IDLE' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2.5 bg-[#0b0b10]/96 p-4 text-center text-white">
            <div className="-skew-x-6 border-2 border-black bg-amber-400 px-3 py-0.5 text-[10px] font-black tracking-wider text-[#0b0b10]">
              TIER {summary.tier} • SCORE {summary.finalScore}
            </div>
            <h2 className="font-comic-display text-2xl tracking-wider text-[#f3ede0] drop-shadow-[3px_3px_0_#e11d48]">
              {summary.rankTitle}
            </h2>
            <div className="text-xs font-bold text-slate-300">
              {runState.failReason ? (
                <span className="text-rose-400">{runState.failReason}</span>
              ) : (
                <span>
                  Saved {runState.seatsUsed}/5 Seats • Fuel {runState.fuel}% • Humanity {runState.humanity}
                </span>
              )}
            </div>

            <div className="bg-newsprint flex max-h-[210px] w-full flex-col gap-1.5 overflow-y-auto border-[3px] border-black p-2 text-left text-[#0b0b10]">
              {runState.log.map((item) => (
                <div key={item.stopNumber} className="border-b-2 border-[#dfd5c0] pb-1 text-[11px]">
                  <div className="flex justify-between font-black">
                    <span>
                      #{item.stopNumber} {item.name}
                    </span>
                    <span className={item.isGoodOutcome ? 'text-emerald-700' : 'text-rose-600'}>
                      {item.outcomeLabel}
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold text-slate-700">{item.detail}</div>
                </div>
              ))}
            </div>

            <div className="flex w-full gap-2">
              <button
                type="button"
                onClick={copyShareManifest}
                className="flex-1 border-2 border-white bg-slate-800 py-2 text-[11px] font-black tracking-wide text-amber-300 uppercase"
              >
                {copiedShare ? 'COPIED RECAP!' : `COPY ${summary.shareGrid}`}
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleStartRun}
                className="comic-shadow-md font-comic-display border-[3px] border-white bg-rose-600 px-5 py-2 text-base tracking-wider text-white uppercase"
              >
                REPLAY ROUTE
              </button>
              <button
                type="button"
                onClick={handlePracticeShuffle}
                className="border-2 border-slate-500 bg-slate-800 px-3 py-2 text-xs font-extrabold text-slate-200 uppercase"
              >
                RANDOM ROUTE
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
