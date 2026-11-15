import { telemetry } from '@devvit/analytics/client/reddit';
import { showToast } from '@devvit/web/client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  advanceTransit,
  applyScan,
  canBoardStop,
  computeFinalSummary,
  createRunState,
  createTourRoute,
  generateDailyRoute,
  getCurrentStop,
  resolveStationChoice,
  type DailyRoute,
  type DailySummaryResponse,
  type DecisionChoice,
  type PostCommentResponse,
  type RunState,
  type ScanMode,
  type ScanResult,
  type StopChoiceRecord,
  type SubmitRunResponse,
} from '../../shared/engine/index.ts';
import { soundEngine } from '../audio/soundEngine.ts';
import {
  BagIcon,
  BioPulseIcon,
  ClueEyeIcon,
  ConsequenceVignette,
  DoorBoardIcon,
  FuelIcon,
  HeartIcon,
  HullIcon,
  ScanBoltIcon,
  SeatPersonIcon,
  SpeakerIcon,
  ThrottleIcon,
  TrackIcon,
} from './ComicIcons.tsx';
import { ComicPortrait } from './ComicPortrait.tsx';
import { DroneIntroCanvas } from './DroneIntroCanvas.tsx';
import { ExteriorViewport } from './ExteriorViewport.tsx';

interface GameCabProps {
  initialRouteId?: string;
}

interface BannerState {
  title: string;
  description: string;
  tone: 'good' | 'warn' | 'danger' | 'cure';
}

const TOUR_ROUTE_ID = 'TRAINING-001';
const TOUR_SEEN_KEY = 'dilemma_express_tour_seen';

type TourStep = null | 1 | 2 | 3 | 4;

interface TourPrompt {
  badge: string;
  body: string;
}

const TOUR_PROMPTS: Record<Exclude<TourStep, null>, TourPrompt> = {
  1: {
    badge: 'STEP 1/4',
    body: 'Sweating & bandaged wrist. Tap SCAN to check infection.',
  },
  2: {
    badge: 'STEP 2/4',
    body: 'Bite confirmed! Tap LEAVE so they do not infect the cabin.',
  },
  3: {
    badge: 'STEP 3/4',
    body: 'Clean pair needing 2 seats. Tap INSPECT to check their bag.',
  },
  4: {
    badge: 'STEP 4/4',
    body: 'Spare fuel found (+15% Fuel)! Tap BOARD to rescue both passengers.',
  },
};

function CrosshairTicks() {
  return (
    <span className="spotlight-crosshair" aria-hidden="true">
      <i className="spotlight-ch-n" />
      <i className="spotlight-ch-s" />
      <i className="spotlight-ch-w" />
      <i className="spotlight-ch-e" />
    </span>
  );
}

function getTodayUtcId(): string {
  return new Date().toISOString().slice(0, 10);
}

function getPastUtcId(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function readTourSeen(): boolean {
  try {
    return window.localStorage.getItem(TOUR_SEEN_KEY) === '1';
  } catch {
    return false;
  }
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
  const [exitAnim, setExitAnim] = useState<'board' | 'leave' | null>(null);
  const [shaking, setShaking] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [tourStep, setTourStep] = useState<TourStep>(null);
  const [tourSeen, setTourSeen] = useState<boolean>(() => readTourSeen());
  const [showDroneIntro, setShowDroneIntro] = useState<boolean>(() => !readTourSeen());
  const [archiveOpen, setArchiveOpen] = useState<boolean>(false);
  const [dailySummary, setDailySummary] = useState<DailySummaryResponse | null>(null);
  const [awardedFlair, setAwardedFlair] = useState<string | null>(null);
  const [commentStatus, setCommentStatus] = useState<'idle' | 'posting' | 'posted' | 'error'>('idle');

  const lastWholeSecRef = useRef<number>(6);
  const phaseDeadlineRef = useRef<number>(0);
  const decisionLockRef = useRef<boolean>(false);
  const runStateRef = useRef<RunState>(runState);
  const scannedModeRef = useRef<ScanMode | null>(scannedMode);
  const decisionsRef = useRef<StopChoiceRecord[]>([]);
  const submittedRunRef = useRef<boolean>(false);

  useEffect(() => {
    runStateRef.current = runState;
  }, [runState]);

  useEffect(() => {
    scannedModeRef.current = scannedMode;
  }, [scannedMode]);

  const markTourSeen = useCallback(() => {
    setTourSeen(true);
    try {
      window.localStorage.setItem(TOUR_SEEN_KEY, '1');
    } catch {
      // Ignore storage failures in sandboxed frames
    }
  }, []);

  useEffect(() => {
    void telemetry.appReady().catch(() => {});
    return () => {
      soundEngine.stopTrainLoop();
    };
  }, []);

  useEffect(() => {
    if (beat === 'IDLE') {
      soundEngine.stopTrainLoop();
    } else {
      soundEngine.duckTrainLoop(beat === 'BANNER');
    }
  }, [beat]);

  // Try fetching canonical server route + daily summary when running inside Devvit Web; fall back silently to local deterministic generator
  useEffect(() => {
    if (routeId === TOUR_ROUTE_ID) return;

    let active = true;
    const localRoute = generateDailyRoute(routeId);
    setTourStep(null);
    setRoute(localRoute);
    setRunState(createRunState(localRoute));
    setBeat('IDLE');
    setBanner(null);
    setScannedMode(null);
    setScanResult(null);
    setAwardedFlair(null);
    setCommentStatus('idle');
    decisionsRef.current = [];
    submittedRunRef.current = false;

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

    fetch(`/api/daily/summary?routeId=${encodeURIComponent(routeId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DailySummaryResponse | null) => {
        if (active && data) {
          setDailySummary(data);
        }
      })
      .catch(() => {
        // Standalone Vite browser mode has no Redis summary
      });

    return () => {
      active = false;
    };
  }, [routeId]);

  const currentStop = getCurrentStop(runState);

  const startStationApproach = useCallback((targetState: RunState) => {
    const approachSec = targetState.route.modifier.approachSeconds;
    decisionLockRef.current = false;
    phaseDeadlineRef.current = performance.now() + approachSec * 1000;
    setScannedMode(null);
    setScanResult(null);
    setBanner(null);
    if (targetState.route.routeId === TOUR_ROUTE_ID) {
      setTourStep(targetState.stopIndex === 0 ? 1 : 3);
    }
    setRunState({ ...targetState, status: 'APPROACH' });
    setTimeLeft(approachSec);
    lastWholeSecRef.current = Math.ceil(approachSec);
    setBeat('APPROACH');
    soundEngine.brake();
  }, []);

  const handleStartRun = () => {
    soundEngine.init();
    soundEngine.horn();
    soundEngine.startTrainLoop();
    const fresh = createRunState(route);
    decisionsRef.current = [];
    submittedRunRef.current = false;
    setAwardedFlair(null);
    setCommentStatus('idle');
    setCopiedShare(false);
    setTourStep(route.routeId === TOUR_ROUTE_ID ? 1 : null);
    if (route.routeId !== TOUR_ROUTE_ID) {
      void telemetry.startJourney().catch(() => {});
    }
    startStationApproach(fresh);
  };

  const handleStartTour = () => {
    soundEngine.init();
    soundEngine.horn();
    soundEngine.startTrainLoop();
    const tourRoute = createTourRoute();
    decisionsRef.current = [];
    submittedRunRef.current = false;
    setAwardedFlair(null);
    setCommentStatus('idle');
    setRouteId(TOUR_ROUTE_ID);
    setRoute(tourRoute);
    const fresh = createRunState(tourRoute);
    setCopiedShare(false);
    setTourStep(1);
    startStationApproach(fresh);
  };

  const handleSkipTour = () => {
    markTourSeen();
    soundEngine.stopTrainLoop();
    setTourStep(null);
    setBanner(null);
    setRouteId(getTodayUtcId());
  };

  const handlePracticeShuffle = () => {
    setTourStep(null);
    const randomSeed = `PRACTICE-${Math.floor(1000 + Math.random() * 9000)}`;
    setRouteId(randomSeed);
  };

  const handleSelectArchiveDate = (daysAgo: number) => {
    setTourStep(null);
    setRouteId(getPastUtcId(daysAgo));
  };

  const handleResetDaily = () => {
    setTourStep(null);
    setRouteId(getTodayUtcId());
  };

  const handleDecision = useCallback(
    (choice: DecisionChoice) => {
      if ((beat !== 'APPROACH' && beat !== 'LOCK') || decisionLockRef.current) return;
      decisionLockRef.current = true;

      if (choice === 'BOARD') {
        soundEngine.boardDoor();
      } else {
        soundEngine.windWhoosh();
      }

      const activeStop = getCurrentStop(runStateRef.current);
      if (activeStop) {
        decisionsRef.current = [
          ...decisionsRef.current,
          {
            stopNumber: activeStop.stopNumber,
            archetypeId: activeStop.archetypeId,
            choice,
            scannedMode: scannedModeRef.current,
          },
        ];
        if (runStateRef.current.route.routeId !== TOUR_ROUTE_ID) {
          const activeJourneyId = telemetry.getActiveJourneyId();
          void telemetry
            .interaction({
              action: 'decision',
              actionDetails: choice.toLowerCase(),
            })
            .catch(() => {});
          if (activeJourneyId) {
            void telemetry
              .progress({
                progress: Number(
                  (activeStop.stopNumber / runStateRef.current.route.stops.length).toFixed(2),
                ),
                action: 'stop_resolved',
                actionDetails: choice.toLowerCase(),
              })
              .catch(() => {});
          }
        }
      }

      const resolved = resolveStationChoice(
        runStateRef.current,
        choice,
        scannedModeRef.current,
      );

      if (resolved.triggerShake) {
        const femaleVoice = activeStop?.gender === 'female';
        soundEngine.outbreak(femaleVoice);
        setShaking(true);
        window.setTimeout(() => setShaking(false), 380);
      } else if (
        resolved.tone === 'cure' ||
        (choice === 'BOARD' && activeStop?.truth.traits.includes('MEDIC'))
      ) {
        window.setTimeout(() => soundEngine.needle(), 180);
      }

      setRunState(resolved.nextState);
      setExitAnim(choice === 'BOARD' ? 'board' : 'leave');
      window.setTimeout(() => setExitAnim(null), 340);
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
              if (transit.nextState.route.routeId === TOUR_ROUTE_ID) {
                setTourStep(null);
                markTourSeen();
              }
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
          if (transit.nextState.route.routeId === TOUR_ROUTE_ID) {
            setTourStep(null);
            markTourSeen();
          }
          setBanner(null);
          setRunState(transit.nextState);
          setBeat('IDLE');
        } else {
          startStationApproach(transit.nextState);
        }
      }, 2000);
    },
    [beat, markTourSeen, startStationApproach],
  );

  // 2-Beat rAF Clock Loop anchored to wall-clock phaseDeadlineRef (StrictMode-safe; paused during Tutorial)
  useEffect(() => {
    if ((beat !== 'APPROACH' && beat !== 'LOCK') || tourStep !== null) return;

    let rafId = 0;

    const tick = (now: number) => {
      const remSec = Math.max(0, (phaseDeadlineRef.current - now) / 1000);

      if (beat === 'APPROACH') {
        if (remSec <= 0) {
          const lockDuration = runStateRef.current.route.modifier.lockSeconds;
          soundEngine.phaseAlert();
          phaseDeadlineRef.current = now + lockDuration * 1000;
          lastWholeSecRef.current = Math.ceil(lockDuration);
          setTimeLeft(lockDuration);
          setBeat('LOCK');
          setRunState((s) => ({ ...s, status: 'LOCK' }));
          return;
        }
        setTimeLeft(remSec);
        rafId = requestAnimationFrame(tick);
        return;
      }

      const ceilSec = Math.ceil(remSec);
      if (ceilSec < lastWholeSecRef.current && ceilSec > 0) {
        lastWholeSecRef.current = ceilSec;
        soundEngine.tick(ceilSec <= 2);
      }
      if (remSec <= 0) {
        setTimeLeft(0);
        handleDecision('TIMEOUT');
        return;
      }
      setTimeLeft(remSec);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [beat, handleDecision, tourStep]);

  const handleScan = (mode: ScanMode) => {
    if ((beat !== 'APPROACH' && beat !== 'LOCK') || scannedMode !== null) return;
    if (tourStep === 1 && mode !== 'BIO') return;
    if (tourStep === 3 && mode !== 'CARGO') return;

    const applied = applyScan(runState, mode);
    if (!applied) return;

    soundEngine.scan(mode === 'BIO');
    setRunState(applied.nextState);
    setScannedMode(mode);
    setScanResult(applied.result);

    if (tourStep === 1 && mode === 'BIO') {
      setTourStep(2);
    } else if (tourStep === 3 && mode === 'CARGO') {
      setTourStep(4);
    } else {
      void telemetry
        .interaction({ action: 'scan', actionDetails: mode.toLowerCase() })
        .catch(() => {});
    }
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
      cells.push({ label: '', filled: false, family: false });
    }
    return cells.slice(0, runState.maxSeats);
  }, [runState.passengers, runState.maxSeats]);

  const totalPhaseDuration =
    beat === 'APPROACH' ? route.modifier.approachSeconds : route.modifier.lockSeconds;
  const clockPct = Math.max(0, Math.min(100, (timeLeft / totalPhaseDuration) * 100));
  const tourActive = tourStep !== null;
  const tourPrompt = tourStep !== null ? TOUR_PROMPTS[tourStep] : null;
  const isTourRoute = routeId === TOUR_ROUTE_ID;
  const canAct = beat === 'APPROACH' || beat === 'LOCK';
  const canScan = canAct && runState.scansLeft > 0 && scannedMode === null;
  const canBioScan = canScan && (!tourActive || tourStep === 1);
  const canCargoScan = canScan && (!tourActive || tourStep === 3);
  const canLeave = canAct && (!tourActive || tourStep === 2);
  const canBoard =
    canAct && currentStop !== null && canBoardStop(runState, currentStop) && (!tourActive || tourStep === 4);

  const isGameOver =
    runState.status === 'VICTORY' ||
    runState.status === 'FAILED_FUEL' ||
    runState.status === 'FAILED_HULL';
  const summary = useMemo(() => computeFinalSummary(runState), [runState]);

  useEffect(() => {
    if (!isGameOver || beat !== 'IDLE' || isTourRoute || submittedRunRef.current) return;
    submittedRunRef.current = true;

    if (telemetry.getActiveJourneyId()) {
      void telemetry
        .endJourney({
          complete: runState.status === 'VICTORY',
          game: { win: runState.status === 'VICTORY', score: summary.finalScore },
        })
        .catch(() => {});
    }

    const cured = runState.passengers.some((p) => p.traits.includes('VACCINE'));
    const isOfficialDaily = routeId === getTodayUtcId();

    fetch('/api/run/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        routeId,
        decisions: decisionsRef.current,
        score: summary.finalScore,
        tier: summary.tier,
        rankTitle: summary.rankTitle,
        outcomeStatus: runState.status,
        seatsUsed: runState.seatsUsed,
        fuel: runState.fuel,
        humanity: runState.humanity,
        cured,
        isOfficialDaily,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SubmitRunResponse | null) => {
        if (!data) return;
        setDailySummary(data.summary);
        if (data.awardedFlair) {
          setAwardedFlair(data.awardedFlair);
          try {
            showToast({ text: `Flair unlocked: ${data.awardedFlair}`, appearance: 'success' });
          } catch {
            // Standalone Vite mode ignores Devvit toast
          }
        }
      })
      .catch(() => {
        // Standalone Vite preview has no Devvit backend
      });
  }, [
    beat,
    isGameOver,
    isTourRoute,
    routeId,
    runState.fuel,
    runState.humanity,
    runState.passengers,
    runState.seatsUsed,
    runState.status,
    summary.finalScore,
    summary.rankTitle,
    summary.tier,
  ]);

  const handlePostComment = async () => {
    if (commentStatus === 'posting' || commentStatus === 'posted') return;
    setCommentStatus('posting');
    try {
      const res = await fetch('/api/run/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          routeId: route.routeId,
          routeNumber: route.routeNumber,
          score: summary.finalScore,
          tier: summary.tier,
          rankTitle: summary.rankTitle,
          shareGrid: summary.shareGrid,
          streak: dailySummary?.streak ?? 0,
        }),
      });
      const data = (await res.json()) as PostCommentResponse;
      if (res.ok && data.ok) {
        setCommentStatus('posted');
        void telemetry
          .interaction({ action: 'share_comment', actionDetails: summary.tier })
          .catch(() => {});
        try {
          showToast({ text: 'Recap posted to thread!', appearance: 'success' });
        } catch {
          // Standalone mode
        }
      } else {
        setCommentStatus('error');
      }
    } catch {
      setCommentStatus('error');
    }
  };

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
        {showDroneIntro && <DroneIntroCanvas onComplete={() => setShowDroneIntro(false)} />}

        {/* TOP HUD */}
        <header className="flex flex-col gap-1.5 border-b-4 border-[#0b0b10] bg-[#0b0b10] px-2.5 py-2 text-white">
          <div className="grid grid-cols-4 gap-1.5">
            <div className="-skew-x-6 border-2 border-black bg-[#232838] px-1.5 py-1" title="Station Progress">
              <div className="flex skew-x-6 items-center gap-1 text-[8.5px] font-extrabold tracking-wider text-slate-400">
                <TrackIcon className="h-3 w-3 text-amber-400" />
                <span>STOP</span>
              </div>
              <div className="skew-x-6 text-xs font-black text-amber-400">
                {Math.min(runState.stopIndex + 1, route.stops.length)}/{route.stops.length}
              </div>
            </div>
            <div className="-skew-x-6 border-2 border-black bg-[#232838] px-1.5 py-1" title="Locomotive Fuel">
              <div className="flex skew-x-6 items-center gap-1 text-[8.5px] font-extrabold tracking-wider text-slate-400">
                <FuelIcon className="h-3 w-3 text-amber-400" />
                <span>FUEL</span>
              </div>
              <div
                key={`fuel-${runState.fuel}`}
                className={`animate-stat-pop skew-x-6 text-xs font-black ${
                  runState.fuel <= 20 ? 'animate-pulse-urgent text-rose-500' : 'text-amber-400'
                }`}
              >
                {runState.fuel}%
              </div>
            </div>
            <div className="-skew-x-6 border-2 border-black bg-[#232838] px-1.5 py-1" title="Carriage Hull Integrity">
              <div className="flex skew-x-6 items-center gap-1 text-[8.5px] font-extrabold tracking-wider text-slate-400">
                <HullIcon className="h-3 w-3 text-sky-400" />
                <span>HULL</span>
              </div>
              <div
                key={`hull-${runState.hull}`}
                className={`animate-stat-pop skew-x-6 text-xs font-black ${
                  runState.hull <= 30 ? 'animate-pulse-urgent text-rose-500' : 'text-sky-400'
                }`}
              >
                {runState.hull}%
              </div>
            </div>
            <div className="-skew-x-6 border-2 border-black bg-[#232838] px-1.5 py-1" title="Humanity Score">
              <div className="flex skew-x-6 items-center gap-1 text-[8.5px] font-extrabold tracking-wider text-slate-400">
                <HeartIcon className="h-3 w-3 text-emerald-400" />
                <span>MORALE</span>
              </div>
              <div
                key={`hum-${runState.humanity}`}
                className="animate-stat-pop skew-x-6 text-xs font-black text-emerald-400"
              >
                {runState.humanity}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="flex items-center gap-1 text-[9px] font-black tracking-widest text-slate-400">
              <SeatPersonIcon className="h-3 w-3 text-slate-400" />
              <span>{runState.seatsUsed}/5</span>
            </span>
            <div className="grid flex-1 grid-cols-5 gap-1">
              {seatCells.map((cell, idx) => (
                <div
                  key={idx}
                  className={`flex h-5 items-center justify-center gap-0.5 border-2 text-[9px] font-black tracking-wide ${
                    cell.filled
                      ? cell.family
                        ? 'animate-stat-pop border-black bg-amber-400 text-[#0b0b10]'
                        : 'animate-stat-pop border-black bg-emerald-500 text-[#0b0b10]'
                      : 'border-dashed border-[#30374c] bg-[#141720] text-slate-500'
                  }`}
                >
                  {cell.filled && (
                    <>
                      <SeatPersonIcon className="h-2.5 w-2.5" />
                      <span>{cell.label}</span>
                    </>
                  )}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute SFX' : 'Mute SFX'}
              aria-label={muted ? 'Unmute SFX' : 'Mute SFX'}
              className="flex h-5 items-center justify-center border-2 border-[#30374c] bg-[#141720] px-1.5 text-slate-300 hover:border-amber-400"
            >
              <SpeakerIcon muted={muted} className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* COMIC EXTERIOR WINDOW + STAGE */}
        <div className="relative h-[182px] shrink-0 overflow-hidden border-b-4 border-[#0b0b10] bg-[#190910]">
          <ExteriorViewport cruising={!canAct} fxTone={beat === 'BANNER' && banner ? banner.tone : null} />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 88%, rgba(254,240,138,0.24) 0%, rgba(245,158,11,0.08) 45%, rgba(11,11,16,0.58) 85%)',
            }}
          />

          <div className="comic-shadow-sm absolute top-2 left-2 border-2 border-[#0b0b10] bg-amber-400 px-2 py-0.5 text-[10px] font-black tracking-wide text-[#0b0b10] uppercase">
            {isTourRoute ? 'TUTORIAL' : `ROUTE #${route.routeNumber}`}
          </div>
          <div className="comic-shadow-sm absolute top-2 right-2 flex items-center gap-1 border-2 border-[#0b0b10] bg-cyan-400 px-2 py-0.5 text-[10px] font-black text-[#0b0b10]">
            <ScanBoltIcon className="h-3.5 w-3.5" />
            <span>{runState.scansLeft}</span>
          </div>

          {currentStop && (canAct || exitAnim !== null) && (
            <div
              className={`absolute bottom-0 left-1/2 h-[152px] w-[148px] -translate-x-1/2 transition-all duration-200 ${
                exitAnim === 'board'
                  ? 'animate-portrait-board'
                  : exitAnim === 'leave'
                    ? 'animate-portrait-leave'
                    : ''
              }`}
            >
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
            className={`h-full ${
              tourActive ? 'bg-cyan-700' : beat === 'LOCK' ? 'bg-rose-600' : 'bg-amber-500'
            }`}
            style={{ width: canAct && !tourActive ? `${clockPct}%` : '100%' }}
          />
          <div className="absolute inset-0 flex items-center justify-between px-2.5 text-[11px] font-black tracking-wider text-white drop-shadow-[1px_1px_0_#000]">
            <span>
              {tourActive
                ? 'TUTORIAL'
                : beat === 'APPROACH'
                  ? 'OBSERVE'
                  : beat === 'LOCK'
                    ? 'DECIDE NOW!'
                    : route.modifier.name}
            </span>
            <span>{tourActive ? 'PAUSED' : canAct ? `${Math.max(0, timeLeft).toFixed(1)}s` : '--'}</span>
          </div>
        </div>

        {/* NEWSPRINT DOSSIER CARD */}
        <div className="bg-newsprint comic-scroll flex flex-1 flex-col gap-2 overflow-y-auto px-3 py-2.5">
          {tourPrompt && canAct && (
            <div className="comic-shadow-sm flex items-center justify-between gap-2 border-2 border-[#0b0b10] bg-amber-300 px-2.5 py-2 text-[#0b0b10]">
              <div className="min-w-0 flex-1">
                <span className="inline-block bg-[#0b0b10] px-1.5 py-0.5 text-[9.5px] font-black tracking-wider text-amber-300 uppercase">
                  {tourPrompt.badge}
                </span>
                <p className="mt-0.5 text-[11.5px] leading-snug font-extrabold">{tourPrompt.body}</p>
              </div>
              <button
                type="button"
                onClick={handleSkipTour}
                className="shrink-0 border-2 border-[#0b0b10] bg-[#f3ede0] px-2 py-1 text-[9.5px] font-black uppercase hover:bg-white"
              >
                Skip
              </button>
            </div>
          )}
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

              <div className="comic-shadow-md border-2 border-[#0b0b10] bg-white px-2.5 py-1.5 text-[12px] leading-snug font-bold text-[#0b0b10]">
                {currentStop.plea}
              </div>

              <div className="flex flex-col gap-1">
                {scanResult && (
                  <div
                    className={`border-2 px-2 py-1 text-[11px] font-extrabold ${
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
                    className="flex items-start gap-1.5 border-2 border-[#0b0b10] bg-[#dfd5c0] px-2 py-1 text-[11px] leading-tight font-bold text-[#0b0b10]"
                  >
                    <ClueEyeIcon className="mt-0.5 h-3 w-3 shrink-0 text-[#0b0b10]" />
                    <span>{clue}</span>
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
              disabled={!canBioScan}
              onClick={() => handleScan('BIO')}
              className={`comic-shadow-sm relative flex items-center justify-center gap-1.5 border-2 border-black py-1.5 text-[11px] font-black tracking-wide uppercase active:translate-x-0.5 active:translate-y-0.5 ${
                tourStep === 1
                  ? 'spotlight-target bg-[#163344] text-[#fef08a]'
                  : tourActive
                    ? 'pointer-events-none bg-slate-800 text-sky-100 opacity-25 shadow-none'
                    : 'bg-slate-800 text-sky-100 disabled:opacity-35 disabled:shadow-none'
              }`}
            >
              <span className="relative z-[2] flex items-center gap-1.5">
                <BioPulseIcon className="h-3.5 w-3.5 text-cyan-300" />
                <span>SCAN</span>
              </span>
              {tourStep === 1 && <CrosshairTicks />}
            </button>
            <button
              type="button"
              disabled={!canCargoScan}
              onClick={() => handleScan('CARGO')}
              className={`comic-shadow-sm relative flex items-center justify-center gap-1.5 border-2 border-black py-1.5 text-[11px] font-black tracking-wide uppercase active:translate-x-0.5 active:translate-y-0.5 ${
                tourStep === 3
                  ? 'spotlight-target bg-[#163344] text-[#fef08a]'
                  : tourActive
                    ? 'pointer-events-none bg-slate-800 text-sky-100 opacity-25 shadow-none'
                    : 'bg-slate-800 text-sky-100 disabled:opacity-35 disabled:shadow-none'
              }`}
            >
              <span className="relative z-[2] flex items-center gap-1.5">
                <BagIcon className="h-3.5 w-3.5 text-amber-300" />
                <span>INSPECT</span>
              </span>
              {tourStep === 3 && <CrosshairTicks />}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!canLeave}
              onClick={() => handleDecision('LEAVE')}
              className={`comic-shadow-md relative flex flex-col items-center border-[3px] bg-rose-600 py-1.5 text-white uppercase active:translate-x-0.5 active:translate-y-0.5 ${
                tourStep === 2
                  ? 'spotlight-target border-amber-300'
                  : tourActive
                    ? 'pointer-events-none border-[#0b0b10] opacity-25 shadow-none'
                    : 'border-[#0b0b10] disabled:opacity-35 disabled:shadow-none'
              }`}
            >
              <span className="font-comic-display relative z-[2] flex items-center gap-1.5 text-base tracking-wider">
                <ThrottleIcon className="h-4 w-4" />
                <span>LEAVE</span>
              </span>
              <span className="relative z-[2] text-[9.5px] font-bold opacity-90">Skip Stop</span>
              {tourStep === 2 && <CrosshairTicks />}
            </button>
            <button
              type="button"
              disabled={!canBoard}
              onClick={() => handleDecision('BOARD')}
              className={`comic-shadow-md relative flex flex-col items-center border-[3px] bg-emerald-600 py-1.5 text-white uppercase active:translate-x-0.5 active:translate-y-0.5 ${
                tourStep === 4
                  ? 'spotlight-target border-amber-300'
                  : tourActive
                    ? 'pointer-events-none border-[#0b0b10] opacity-25 shadow-none'
                    : 'border-[#0b0b10] disabled:opacity-35 disabled:shadow-none'
              }`}
            >
              <span className="font-comic-display relative z-[2] flex items-center gap-1.5 text-base tracking-wider">
                <DoorBoardIcon className="h-4 w-4" />
                <span>BOARD</span>
              </span>
              <span className="relative z-[2] flex items-center gap-1 text-[9.5px] font-bold opacity-90">
                <SeatPersonIcon count={currentStop?.seatsRequired === 2 ? 2 : 1} className="h-3 w-3" />
                <span>
                  {currentStop && !canBoardStop(runState, currentStop)
                    ? `Need ${currentStop.seatsRequired}`
                    : currentStop?.seatsRequired === 2
                      ? '2 Seats'
                      : '1 Seat'}
                </span>
              </span>
              {tourStep === 4 && <CrosshairTicks />}
            </button>
          </div>
        </div>

        {/* CONSEQUENCE BANNER + ANIMATED VIGNETTE */}
        {beat === 'BANNER' && banner && (
          <>
            <div
              className="animate-vignette-flash pointer-events-none absolute inset-0 z-10"
              style={{
                boxShadow:
                  banner.tone === 'danger'
                    ? 'inset 0 0 70px rgba(225, 29, 72, 0.72)'
                    : banner.tone === 'cure'
                      ? 'inset 0 0 70px rgba(14, 165, 233, 0.65)'
                      : banner.tone === 'warn'
                        ? 'inset 0 0 60px rgba(245, 158, 11, 0.55)'
                        : 'inset 0 0 60px rgba(16, 185, 129, 0.55)',
              }}
            />
            <div
              key={banner.title}
              className="comic-shadow-lg animate-comic-slam absolute top-[41%] right-3.5 left-3.5 z-20 flex items-center gap-3 border-4 border-[#0b0b10] bg-[#f3ede0] p-3 text-left"
            >
              <ConsequenceVignette tone={banner.tone} />
              <div className="min-w-0 flex-1">
                <div
                  className={`font-comic-display mb-0.5 text-lg leading-none tracking-wider ${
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
            </div>
          </>
        )}

        {/* START MODAL */}
        {runState.status === 'READY' && beat === 'IDLE' && !showDroneIntro && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#0b0b10]/94 p-5 text-center text-white">
            <div className="-skew-x-6 border-2 border-black bg-amber-400 px-3 py-0.5 text-[10.5px] font-black tracking-wider text-[#0b0b10]">
              ROUTE #{route.routeNumber}
            </div>
            <h1 className="font-comic-display text-4xl leading-none tracking-wider text-[#f3ede0] drop-shadow-[4px_4px_0_#e11d48]">
              DILEMMA
              <br />
              EXPRESS
            </h1>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span className="border border-slate-600 bg-[#171a24] px-2.5 py-1 text-[11px] font-extrabold text-slate-200">
                ⚡ {route.modifier.startingScans} Scans
              </span>
              <span className="border border-slate-600 bg-[#171a24] px-2.5 py-1 text-[11px] font-extrabold text-slate-200">
                🪑 5 Seats
              </span>
              <span className="border border-slate-600 bg-[#171a24] px-2.5 py-1 text-[11px] font-extrabold text-slate-200">
                ⛽ 60% Fuel
              </span>
            </div>
            <button
              type="button"
              disabled={!tourSeen}
              onClick={handleStartRun}
              className={`comic-shadow-md font-comic-display border-[3px] border-white bg-rose-600 px-8 py-2.5 text-lg tracking-wider text-white uppercase active:translate-x-0.5 active:translate-y-0.5 ${
                !tourSeen ? 'pointer-events-none opacity-25 shadow-none' : ''
              }`}
            >
              START RUN
            </button>
            <button
              type="button"
              onClick={handleStartTour}
              className={`relative border-2 px-5 py-2 text-[11px] font-black tracking-wider uppercase ${
                !tourSeen
                  ? 'spotlight-target border-amber-300 bg-[#143642] text-[#fef08a]'
                  : 'border-cyan-400 bg-slate-800 text-cyan-200 hover:border-amber-400'
              }`}
            >
              <span className="relative z-[2]">TUTORIAL</span>
              {!tourSeen && <CrosshairTicks />}
            </button>
            {!tourSeen && (
              <button
                type="button"
                onClick={markTourSeen}
                className="text-[11px] font-extrabold text-slate-400 underline hover:text-slate-200"
              >
                Skip tutorial →
              </button>
            )}
            <button
              type="button"
              disabled={!tourSeen}
              onClick={() => setArchiveOpen((v) => !v)}
              className={`text-[11px] font-extrabold text-slate-400 underline hover:text-slate-200 ${
                !tourSeen ? 'pointer-events-none opacity-25' : ''
              }`}
            >
              Practice &amp; Past Routes {archiveOpen ? '▴' : '▾'}
            </button>
            {archiveOpen && tourSeen && (
              <div className="flex flex-wrap justify-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePracticeShuffle}
                  className="border border-slate-600 bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:border-amber-400"
                >
                  Random Run
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectArchiveDate(1)}
                  className="border border-slate-600 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-300 hover:border-amber-400"
                >
                  Yesterday
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectArchiveDate(2)}
                  className="border border-slate-600 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-300 hover:border-amber-400"
                >
                  2 Days Ago
                </button>
                {routeId !== getTodayUtcId() && (
                  <button
                    type="button"
                    onClick={handleResetDaily}
                    className="border border-slate-600 bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-amber-300 hover:border-amber-400"
                  >
                    Today&apos;s Daily
                  </button>
                )}
              </div>
            )}
            {dailySummary && (dailySummary.totalRuns > 0 || dailySummary.streak > 0) && (
              <div className="text-[10px] font-bold tracking-wide text-amber-300/90">
                {dailySummary.totalRuns > 0
                  ? `${dailySummary.survivalRate}% Survival (${dailySummary.totalRuns} runs)`
                  : 'First run today'}
                {dailySummary.streak > 0 ? ` • ${dailySummary.streak}d Streak` : ''}
              </div>
            )}
          </div>
        )}

        {/* END OF RUN MODAL */}
        {isGameOver && beat === 'IDLE' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#0b0b10]/96 p-4 text-center text-white">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <div className="-skew-x-6 border-2 border-black bg-amber-400 px-3 py-0.5 text-[10px] font-black tracking-wider text-[#0b0b10]">
                {isTourRoute
                  ? `TUTORIAL COMPLETE • SCORE ${summary.finalScore}`
                  : `TIER ${summary.tier} • SCORE ${summary.finalScore}`}
              </div>
              {!isTourRoute && dailySummary && dailySummary.streak > 0 && (
                <div className="border-2 border-black bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white">
                  {dailySummary.streak}D STREAK
                </div>
              )}
              {awardedFlair && (
                <div className="border-2 border-black bg-cyan-400 px-2 py-0.5 text-[10px] font-black text-[#0b0b10]">
                  FLAIR: {awardedFlair}
                </div>
              )}
            </div>

            <h2 className="font-comic-display text-2xl tracking-wider text-[#f3ede0] drop-shadow-[3px_3px_0_#e11d48]">
              {isTourRoute ? 'READY FOR SECTOR 9' : summary.rankTitle}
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

            <div className="bg-newsprint comic-scroll flex max-h-[195px] w-full flex-col gap-1.5 overflow-y-auto border-[3px] border-black p-2 text-left text-[#0b0b10]">
              {runState.log.map((item) => {
                const hiveStat = dailySummary?.perStop.find((s) => s.stopNumber === item.stopNumber);
                return (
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
                    {!isTourRoute && hiveStat && hiveStat.total > 0 && (
                      <div className="mt-0.5 text-[9.5px] font-black text-sky-900">
                        Reddit Hive-Mind ({hiveStat.total}): {hiveStat.boardedPct}% boarded •{' '}
                        {hiveStat.leftPct}% left
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!isTourRoute && dailySummary && dailySummary.leaderboard.length > 0 && (
              <div className="w-full border-2 border-slate-700 bg-[#171a24] px-2.5 py-1 text-left text-[10px]">
                <div className="font-black tracking-wider text-amber-400 uppercase">
                  Today&apos;s Top Conductors
                </div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 font-bold text-slate-200">
                  {dailySummary.leaderboard.slice(0, 3).map((entry, idx) => (
                    <span key={entry.username}>
                      #{idx + 1} u/{entry.username} ({entry.score})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {!isTourRoute && (
              <div className="flex w-full gap-2">
                <button
                  type="button"
                  onClick={copyShareManifest}
                  className="flex-1 border-2 border-white bg-slate-800 py-2 text-[10.5px] font-black tracking-wide text-amber-300 uppercase"
                >
                  {copiedShare ? 'COPIED RECAP!' : `COPY ${summary.shareGrid}`}
                </button>
                <button
                  type="button"
                  onClick={handlePostComment}
                  disabled={commentStatus === 'posting' || commentStatus === 'posted'}
                  className="border-2 border-cyan-300 bg-cyan-900 px-3 py-2 text-[10.5px] font-black tracking-wide text-cyan-100 uppercase disabled:opacity-55"
                >
                  {commentStatus === 'posting'
                    ? 'POSTING...'
                    : commentStatus === 'posted'
                      ? 'POSTED!'
                      : commentStatus === 'error'
                        ? 'REDDIT ONLY'
                        : 'POST COMMENT'}
                </button>
              </div>
            )}

            <div className="flex gap-2">
              {isTourRoute ? (
                <>
                  <button
                    type="button"
                    onClick={handleResetDaily}
                    className="comic-shadow-md font-comic-display border-[3px] border-white bg-rose-600 px-5 py-2 text-base tracking-wider text-white uppercase"
                  >
                    PLAY TODAY&apos;S DAILY
                  </button>
                  <button
                    type="button"
                    onClick={handleStartRun}
                    className="border-2 border-slate-500 bg-slate-800 px-3 py-2 text-xs font-extrabold text-slate-200 uppercase"
                  >
                    REPLAY TUTORIAL
                  </button>
                </>
              ) : (
                <>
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
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
