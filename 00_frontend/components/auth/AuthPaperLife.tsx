"use client";

import { useEffect, useRef } from "react";

/* Nửa kem của trang đăng nhập: mây, chim, lá rơi (cùng kiểu PixelBackground của Dashboard,
   bản nhẹ). */
const SEAM_DESKTOP = 806 / 1440; // vùng kem nằm bên phải; điện thoại thì kem phủ cả trang
const birds = [
  { x: 0.64, y: 0.15, speed: 0.02, phase: 0 },
  { x: 0.68, y: 0.175, speed: 0.02, phase: 1.4 },
  { x: 0.9, y: 0.3, speed: 0.016, phase: 2.2 },
];
const leaves = Array.from({ length: 6 }, (_, i) => ({
  x: (i * 0.16 + 0.05) % 1,
  y: (i * 0.137) % 1,
  vy: 0.024 + (i % 5) * 0.006,
  vx: -(0.008 + (i % 4) * 0.004),
  amp: 12 + (i % 4) * 5,
  freq: 1.2 + (i % 3) * 0.5,
  phase: i * 1.7,
  color: ["#6B8E4E", "#D8A63C", "#C45B47"][i % 3],
  hi: ["#95BA6F", "#FFD979", "#E68A73"][i % 3],
}));

export default function AuthPaperLife() {
  const lifeRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const life = lifeRef.current;
    const c = life?.getContext("2d");
    if (!life || !c) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let SEAM = SEAM_DESKTOP;
    let raf = 0;
    let last = 0;

    function resize() {
      w = window.innerWidth;
      SEAM = w <= 980 ? 0 : SEAM_DESKTOP;
      h = window.innerHeight;
      life!.width = w;
      life!.height = h;
      c!.imageSmoothingEnabled = false;
    }

    function render(dt: number, t: number) {
      c!.clearRect(0, 0, w, h);
      c!.save();
      c!.beginPath();
      c!.rect(w * SEAM, 0, w, h);
      c!.clip();
      for (const b of birds) {
        if (!reduced) {
          b.x += b.speed * dt;
          if (b.x > 1.08) b.x = SEAM - 0.08;
        }
        const bx = Math.round(b.x * w);
        const by = Math.round(b.y * h + Math.sin(t * 2 + b.phase) * 5);
        c!.fillStyle = "rgba(88, 62, 46, 0.78)";
        c!.fillRect(bx, by, 2, 2);
        c!.fillRect(bx + 2, by, 2, 2);
        if (Math.sin(t * 7 + b.phase) > 0) {
          c!.fillRect(bx - 2, by - 2, 2, 2);
          c!.fillRect(bx - 4, by - 4, 2, 2);
          c!.fillRect(bx + 4, by - 2, 2, 2);
          c!.fillRect(bx + 6, by - 4, 2, 2);
        } else {
          c!.fillRect(bx - 2, by + 2, 2, 2);
          c!.fillRect(bx - 4, by + 2, 2, 2);
          c!.fillRect(bx + 4, by + 2, 2, 2);
          c!.fillRect(bx + 6, by + 2, 2, 2);
        }
      }
      for (const lf of leaves) {
        if (!reduced) {
          lf.x += lf.vx * dt;
          lf.y += lf.vy * dt;
          if (lf.y > 1.04) {
            lf.y = -0.04;
            lf.x = SEAM + Math.random() * (1 - SEAM);
          }
          if (lf.x < SEAM - 0.02) lf.x = 1.02;
        }
        const lx = Math.round(lf.x * w + (reduced ? 0 : Math.sin(t * lf.freq + lf.phase) * lf.amp));
        const ly = Math.round(lf.y * h);
        const tilt = Math.sin(t * 3 + lf.phase) > 0 ? 1 : -1;
        c!.fillStyle = lf.color;
        c!.fillRect(lx + 1, ly, 4, 2);
        c!.fillRect(lx, ly + 2, 6, 2);
        c!.fillRect(lx + 2 * tilt + 1, ly + 4, 2, 2);
        c!.fillStyle = lf.hi;
        c!.fillRect(lx + 2, ly + 1, 2, 2);
      }
      c!.restore();
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return;
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      render(dt, now / 1000);
    }
    const start = () => {
      if (reduced || raf || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVis = () => (document.hidden ? stop() : start());
    const onResize = () => {
      resize();
      render(0, performance.now() / 1000);
    };

    resize();
    render(0, 0);
    start();
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={lifeRef} className="kma-portal-life" aria-hidden="true" />;
}
