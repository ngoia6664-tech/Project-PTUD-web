"use client";

import { useEffect, useRef } from "react";

/**
 * Nền pixel động toàn màn hình (port từ demo kma-pixel-dashboard-demo.html):
 * - Light: trời nắng sớm, mây, đồi + thông, chim, lá rơi, hạt nắng.
 * - Dark: rừng đêm, sao, thông 2 lớp, đom đóm (né con trỏ chuột).
 */

type Rgb = "lime" | "rose" | "gold";

function rand(n: number) {
  return Math.random() * n;
}

function makeScene() {
  return {
    stars: Array.from({ length: 44 }, (_, i) => ({
      x: (i * 0.173 + 0.03) % 1,
      y: (i * 0.097 + 0.04) % 0.56,
      phase: i * 0.9,
      size: i % 4 === 0 ? 3 : 2,
    })),
    fireflies: Array.from({ length: 56 }, (_, i) => ({
      x: Math.random(),
      y: 0.12 + rand(0.86),
      size: i % 3 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
      vy: -(0.008 + rand(0.016)),
      vx: (Math.random() - 0.5) * 0.012,
      swayAmp: 10 + rand(18),
      swayFreq: 0.7 + rand(1.1),
      phase: rand(Math.PI * 2),
      tint: (i % 5 === 0 ? "lime" : i % 7 === 0 ? "rose" : "gold") as Rgb,
    })),
    clouds: [
      { x: 0.08, y: 0.11, w: 96, speed: 0.004 },
      { x: 0.42, y: 0.07, w: 120, speed: 0.003 },
      { x: 0.78, y: 0.14, w: 88, speed: 0.005 },
    ],
    birds: [
      { x: 0.12, y: 0.13, speed: 0.022, phase: 0.0 },
      { x: 0.155, y: 0.155, speed: 0.022, phase: 1.4 },
      { x: 0.185, y: 0.12, speed: 0.022, phase: 2.6 },
      { x: 0.68, y: 0.2, speed: 0.017, phase: 0.8 },
      { x: 0.715, y: 0.22, speed: 0.017, phase: 2.1 },
    ],
    leaves: Array.from({ length: 24 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vy: 0.022 + rand(0.026),
      vx: -(0.008 + rand(0.014)),
      swayAmp: 12 + rand(18),
      swayFreq: 1.2 + rand(1.4),
      phase: rand(Math.PI * 2),
      color: ["#6B8E4E", "#D8A63C", "#C45B47"][i % 3],
      hi: ["#95BA6F", "#FFD979", "#E68A73"][i % 3],
    })),
  };
}

function drawBird(ctx: CanvasRenderingContext2D, x: number, y: number, up: boolean) {
  const bx = Math.round(x);
  const by = Math.round(y);
  ctx.fillStyle = "rgba(88, 62, 46, 0.72)";
  ctx.fillRect(bx, by, 4, 2);
  if (up) {
    ctx.fillRect(bx - 4, by - 3, 4, 2);
    ctx.fillRect(bx + 4, by - 3, 4, 2);
    ctx.fillRect(bx - 6, by - 5, 2, 2);
    ctx.fillRect(bx + 8, by - 5, 2, 2);
  } else {
    ctx.fillRect(bx - 4, by + 2, 4, 2);
    ctx.fillRect(bx + 4, by + 2, 4, 2);
  }
}

function drawPine(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  color: string,
) {
  ctx.fillStyle = color;
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const ty = baseY - Math.round((height * (t + 1)) / tiers);
    const th = Math.round(height / tiers) + 6;
    const tw = Math.round(height * (0.58 - t * 0.11));
    ctx.fillRect(Math.round(cx - tw / 2), ty, tw, th);
    ctx.fillRect(Math.round(cx - tw * 0.32), ty - 6, Math.round(tw * 0.64), 6);
  }
}

export default function PixelBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const scene = makeScene();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    let w = 0;
    let h = 0;
    let mx = -999;
    let my = -999;
    let raf = 0;
    let last = 0;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.imageSmoothingEnabled = false;
    }

    function render(dt: number, t: number) {
      const c = ctx!;
      const { stars, fireflies, clouds, birds, leaves } = scene;
      if (root.dataset.theme === "dark") {
        const sky = c.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, "#0D0A18");
        sky.addColorStop(0.58, "#1E1128");
        sky.addColorStop(1, "#321528");
        c.fillStyle = sky;
        c.fillRect(0, 0, w, h);

        for (const s of stars) {
          const tw = reduced ? 0.7 : 0.3 + 0.7 * Math.sin(t * 1.6 + s.phase);
          c.fillStyle = `rgba(255, 240, 210, ${(0.65 * tw).toFixed(2)})`;
          c.fillRect(Math.round(s.x * w), Math.round(s.y * h), s.size, s.size);
        }

        const far = "#190E22";
        const near = "#110817";
        c.fillStyle = far;
        c.fillRect(0, h - 76, w, 76);
        for (let x = 20; x < w; x += 62) {
          const boost = x < w * 0.16 || x > w * 0.84 ? 1.55 : 0.85;
          drawPine(c, x, h - 42, Math.round((68 + ((x * 37) % 44)) * boost), far);
        }
        c.fillStyle = near;
        c.fillRect(0, h - 38, w, 38);
        for (let x = 8; x < w; x += 84) {
          const boost = x < w * 0.14 || x > w * 0.86 ? 1.65 : 0.7;
          drawPine(c, x, h - 18, Math.round((56 + ((x * 53) % 36)) * boost), near);
        }

        for (const p of fireflies) {
          if (!reduced) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.y < 0.04) {
              p.y = 0.98;
              p.x = Math.random();
            }
            if (p.x < -0.02) p.x = 1.02;
            if (p.x > 1.02) p.x = -0.02;
          }
          let px = p.x * w + (reduced ? 0 : Math.sin(t * p.swayFreq + p.phase) * p.swayAmp);
          let py = p.y * h;
          const dx = px - mx;
          const dy = py - my;
          const dist = Math.hypot(dx, dy);
          if (dist < 120 && dist > 1) {
            const push = (1 - dist / 120) * 12;
            px += (dx / dist) * push;
            py += (dy / dist) * push;
          }
          const pulse = reduced ? 0.8 : 0.35 + 0.65 * Math.sin(t * 2.4 + p.phase);
          const rgb =
            p.tint === "lime" ? "200, 232, 120" : p.tint === "rose" ? "225, 86, 112" : "255, 218, 138";
          c.fillStyle = `rgba(${rgb}, ${(0.22 * pulse).toFixed(3)})`;
          c.fillRect(Math.round(px - p.size), Math.round(py - p.size), p.size * 3, p.size * 3);
          c.fillStyle = `rgba(${rgb}, ${(0.9 * pulse).toFixed(3)})`;
          c.fillRect(Math.round(px), Math.round(py), p.size, p.size);
        }
      } else {
        const sky = c.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, "#E4F3FA");
        sky.addColorStop(0.5, "#F6EFE0");
        sky.addColorStop(1, "#EFE0C6");
        c.fillStyle = sky;
        c.fillRect(0, 0, w, h);

        for (const cl of clouds) {
          if (!reduced) {
            cl.x += cl.speed * dt;
            if (cl.x > 1.12) cl.x = -0.14;
          }
          const cx = Math.round(cl.x * w);
          const cy = Math.round(cl.y * h);
          c.fillStyle = "rgba(255, 253, 248, 0.82)";
          c.fillRect(cx, cy, cl.w, 14);
          c.fillRect(cx + 16, cy - 8, cl.w - 34, 8);
        }

        c.fillStyle = "rgba(135, 169, 97, 0.26)";
        c.fillRect(0, h - 64, w, 64);
        for (let x = 24; x < w; x += 72) {
          const boost = x < w * 0.15 || x > w * 0.85 ? 1.55 : 0.72;
          drawPine(c, x, h - 34, Math.round(62 * boost), "rgba(107, 142, 78, 0.28)");
        }
        c.fillStyle = "rgba(92, 134, 68, 0.24)";
        c.fillRect(0, h - 28, w, 28);

        for (const b of birds) {
          if (!reduced) {
            b.x += b.speed * dt;
            if (b.x > 1.08) b.x = -0.08;
          }
          drawBird(c, b.x * w, b.y * h + Math.sin(t * 2 + b.phase) * 5, Math.sin(t * 7 + b.phase) > 0);
        }

        for (const lf of leaves) {
          if (!reduced) {
            lf.x += lf.vx * dt;
            lf.y += lf.vy * dt;
            if (lf.y > 1.04) {
              lf.y = -0.04;
              lf.x = Math.random();
            }
            if (lf.x < -0.04) lf.x = 1.04;
          }
          const lx = Math.round(lf.x * w + (reduced ? 0 : Math.sin(t * lf.swayFreq + lf.phase) * lf.swayAmp));
          const ly = Math.round(lf.y * h);
          const tilt = Math.sin(t * 3 + lf.phase) > 0;
          c.fillStyle = lf.color;
          c.fillRect(lx, ly, 6, 4);
          c.fillRect(lx + (tilt ? 2 : -2), ly + 3, 4, 2);
          c.fillStyle = lf.hi;
          c.fillRect(lx + 1, ly + 1, 2, 2);
        }

        // hạt nắng: demo tái dùng 20 đom đóm đầu
        for (let i = 0; i < 20; i++) {
          const p = fireflies[i];
          if (!reduced) {
            p.x += (p.vx - 0.006) * dt;
            p.y += Math.abs(p.vy) * 0.5 * dt;
            if (p.y > 1.02) {
              p.y = -0.02;
              p.x = Math.random();
            }
            if (p.x < -0.02) p.x = 1.02;
          }
          const pulse = 0.45 + 0.55 * Math.sin(t * 1.9 + p.phase);
          c.fillStyle = `rgba(216, 166, 60, ${(0.46 * pulse).toFixed(3)})`;
          c.fillRect(Math.round(p.x * w), Math.round(p.y * h), p.size, p.size);
        }
      }
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // ~30 fps
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      render(dt, now / 1000);
    }
    function start() {
      if (reduced || raf || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    }

    resize();
    render(0, 0);
    start();

    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resize();
        render(0, performance.now() / 1000);
      }, 120);
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    const onMove = (e: PointerEvent) => {
      mx = e.clientX;
      my = e.clientY;
    };
    const onLeave = () => {
      mx = my = -999;
    };
    // đổi theme khi đang đứng yên (reduced motion) vẫn phải vẽ lại
    const mo = new MutationObserver(() => render(0, performance.now() / 1000));
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove);
    document.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      clearTimeout(resizeTimer);
      mo.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        // -1 trong stacking context của .dash-root (isolation: isolate): nằm trên nền root, dưới mọi nội dung
        zIndex: -1,
        pointerEvents: "none",
        imageRendering: "pixelated",
      }}
    />
  );
}
