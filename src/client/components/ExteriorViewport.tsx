import { useEffect, useRef } from 'react';

interface ExteriorViewportProps {
  cruising: boolean;
}

export function ExteriorViewport({ cruising }: ExteriorViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cruisingRef = useRef<boolean>(cruising);

  useEffect(() => {
    cruisingRef.current = cruising;
  }, [cruising]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let speed = 8;
    let scrollX = 0;

    const rain = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 19) % 440,
      y: (i * 29) % 196,
      len: 8 + (i % 8),
    }));

    const draw = () => {
      const targetSpeed = cruisingRef.current ? 10 : 0.28;
      speed += (targetSpeed - speed) * 0.08;
      scrollX += speed;

      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, '#12080d');
      grad.addColorStop(0.68, '#3f121d');
      grad.addColorStop(1, '#6b211a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Stark comic moon
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(366, 42, 21, 0, Math.PI * 2);
      ctx.fill();

      // Parallax skyline
      for (let i = 0; i < 10; i++) {
        let bx = ((i * 68) - scrollX * 0.4) % 680;
        if (bx < -70) bx += 680;
        const bh = 54 + ((i * 41) % 86);
        ctx.fillStyle = '#0b0b10';
        ctx.fillRect(bx, 164 - bh, 52, bh);
        if (i % 3 === 0) {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(bx + 10, 178 - bh, 6, 8);
        }
      }

      // Chasing horde silhouettes
      for (let z = 0; z < 6; z++) {
        let zx = ((z * 82) - scrollX * 0.72) % 500;
        if (zx < -20) zx += 500;
        const bounce = Math.abs(Math.sin(scrollX * 0.09 + z)) * 4;
        ctx.fillStyle = '#09090d';
        ctx.beginPath();
        ctx.arc(zx, 152 - bounce, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(zx - 3.5, 156 - bounce, 7, 14);
      }

      // Concrete platform edge
      ctx.fillStyle = '#0b0b10';
      ctx.fillRect(0, 164, canvas.width, 32);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 164, canvas.width, 4);

      // Acid rain streaks
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const drop of rain) {
        drop.x -= 2 + speed * 0.55;
        drop.y += 8.5;
        if (drop.y > 196) {
          drop.y = -10;
          drop.x = (drop.x + 260) % 450;
        }
        if (drop.x < -15) drop.x = 445;
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - (2 + speed * 0.25), drop.y + drop.len);
      }
      ctx.stroke();

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={440}
      height={196}
      className="block h-full w-full"
    />
  );
}
