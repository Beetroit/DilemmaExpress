import { useCallback, useEffect, useRef, useState } from 'react';

interface DroneIntroCanvasProps {
  onComplete: () => void;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * First-time 2.15s drone approach animation: head-on locomotive racing out of a
 * ruined dusk skyline, banking into the side cab window view. Tap anywhere to skip.
 */
export function DroneIntroCanvas({ onComplete }: DroneIntroCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const doneTriggeredRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);
  const [fading, setFading] = useState(false);

  const finishIntro = useCallback(() => {
    if (doneTriggeredRef.current) return;
    doneTriggeredRef.current = true;
    setFading(true);
    fadeTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current();
    }, 220);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      finishIntro();
      return;
    }

    const durationMs = 2150;
    const start = performance.now();
    const buildings = Array.from({ length: 14 }, (_, i) => ({
      offset: (i - 6.5) * 0.22,
      w: 36 + ((i * 19) % 38),
      h: 70 + ((i * 37) % 130),
      lit: i % 3 === 0,
    }));
    const rain = Array.from({ length: 42 }, (_, i) => ({
      a: (i / 42) * Math.PI * 2,
      r: (i * 29) % 300,
    }));

    let rafId = 0;

    const frame = (now: number) => {
      if (doneTriggeredRef.current) return;
      const raw = Math.min(1, (now - start) / durationMs);
      const w = canvas.width;
      const h = canvas.height;
      const p1 = Math.min(1, raw / 0.55);
      const p2 = raw <= 0.55 ? 0 : easeInOutCubic((raw - 0.55) / 0.45);

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#09070d');
      sky.addColorStop(0.45, '#3b101b');
      sky.addColorStop(1, '#120b12');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(w * 0.74 - p2 * 110, h * 0.16 + p2 * 18, 30 - p2 * 8, 0, Math.PI * 2);
      ctx.fill();

      const horizonY = h * (0.48 - p2 * 0.06);
      const cityPan = p2 * 180;
      for (const b of buildings) {
        const bx = w * 0.5 + b.offset * w * (1 + p2 * 0.8) - cityPan;
        const bh = b.h * (0.65 + p1 * 0.35);
        ctx.fillStyle = '#0b0b10';
        ctx.fillRect(bx - b.w / 2, horizonY - bh + 28, b.w, bh);
        if (b.lit) {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(bx - 5, horizonY - bh + 46, 7, 9);
        }
      }

      ctx.fillStyle = '#14131a';
      ctx.fillRect(0, horizonY + 24, w, h - horizonY);

      if (p2 < 0.85) {
        ctx.save();
        ctx.globalAlpha = 1 - p2 / 0.85;
        const vx = w * 0.5 - p2 * 140;
        const vy = horizonY + 24;
        const sleeperOffset = (raw * 18) % 1;
        ctx.strokeStyle = '#334155';
        for (let i = 0; i < 14; i++) {
          const z = Math.pow((i + sleeperOffset) / 14, 2.2);
          const y = vy + z * (h - vy);
          const halfW = 8 + z * 195;
          ctx.lineWidth = 1.5 + z * 4;
          ctx.beginPath();
          ctx.moveTo(vx - halfW, y);
          ctx.lineTo(vx + halfW, y);
          ctx.stroke();
        }
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(vx - 6, vy);
        ctx.lineTo(vx - 190, h);
        ctx.moveTo(vx + 6, vy);
        ctx.lineTo(vx + 190, h);
        ctx.stroke();
        ctx.restore();
      }

      const trainScale = 0.08 + Math.pow(p1, 2.1) * 1.15;
      const trainCenterX = w * 0.5 - p2 * 220;
      const trainBaseY = horizonY + 24 + Math.pow(p1, 1.9) * 235 - p2 * 40;
      ctx.save();
      ctx.translate(trainCenterX, trainBaseY);
      ctx.scale(trainScale, trainScale);
      if (p2 < 0.6) {
        const tw = 180;
        const th = 190;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
        ctx.beginPath();
        ctx.arc(-10, -th - 35, 36, 0, Math.PI * 2);
        ctx.arc(14, -th - 60, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e2330';
        ctx.strokeStyle = '#0b0b10';
        ctx.lineWidth = 6;
        ctx.fillRect(-tw / 2, -th, tw, th);
        ctx.strokeRect(-tw / 2, -th, tw, th);
        ctx.fillStyle = '#0b0b10';
        ctx.beginPath();
        ctx.moveTo(-tw * 0.56, 0);
        ctx.lineTo(tw * 0.56, 0);
        ctx.lineTo(tw * 0.42, -45);
        ctx.lineTo(-tw * 0.42, -45);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-tw / 2 + 4, -76, tw - 8, 16);
        ctx.fillStyle = '#0b0b10';
        ctx.fillRect(-tw * 0.36, -th + 36, tw * 0.72, 34);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
        ctx.fillRect(-tw * 0.36, -th + 36, tw * 0.72, 34);
        const coneGrad = ctx.createRadialGradient(0, -110, 6, 0, -40, 210);
        coneGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
        coneGrad.addColorStop(0.3, 'rgba(245, 158, 11, 0.35)');
        coneGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.arc(0, -110, 210, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(0, -112, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (p2 > 0.15) {
        const slideT = easeInOutCubic((p2 - 0.15) / 0.85);
        const zoom = 1 + Math.pow(slideT, 2) * 1.45;
        ctx.save();
        ctx.translate(w / 2, h * 0.31);
        ctx.scale(zoom, zoom);
        ctx.translate(-w / 2, -h * 0.31);
        const winX = (1 - slideT) * 280 + 35;
        const winY = 92;
        const winW = 330;
        const winH = 185;
        ctx.fillStyle = '#171a24';
        ctx.beginPath();
        ctx.rect(-300, -300, w + 900, h + 900);
        ctx.rect(winX, winY, winW, winH);
        ctx.fill('evenodd');
        ctx.strokeStyle = '#0b0b10';
        ctx.lineWidth = 6;
        ctx.strokeRect(winX, winY, winW, winH);
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-300, winY + winH + 10, w + 900, 14);
        ctx.restore();
      }

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (const drop of rain) {
        drop.r = (drop.r + 11) % 340;
        ctx.moveTo(w / 2 + Math.cos(drop.a) * drop.r, horizonY + Math.sin(drop.a) * drop.r);
        ctx.lineTo(
          w / 2 + Math.cos(drop.a) * (drop.r + 18),
          horizonY + Math.sin(drop.a) * (drop.r + 18),
        );
      }
      ctx.stroke();

      if (raw < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        finishIntro();
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    };
  }, [finishIntro]);

  return (
    <button
      type="button"
      onClick={finishIntro}
      aria-label="Skip intro animation"
      className={`absolute inset-0 z-50 flex cursor-pointer items-center justify-center bg-[#08080c] transition-opacity duration-200 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={400}
        height={710}
        className="h-full w-full object-cover"
      />
      <span className="pointer-events-none absolute right-3 bottom-3 rounded border border-slate-500/40 bg-[#0b0b10]/75 px-2 py-0.5 text-[10px] font-black tracking-widest text-slate-300 uppercase">
        Tap to skip
      </span>
    </button>
  );
}
