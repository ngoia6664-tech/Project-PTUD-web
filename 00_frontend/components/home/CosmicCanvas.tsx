"use client";

import { type MutableRefObject, useEffect, useRef } from "react";

/**
 * Lớp Canvas nền Vũ trụ Mật mã tối giản chạy xuyên suốt 6 section của Trang Home:
 * - Chỉ 46 hạt ánh sáng siêu mảnh, độ mờ dịu, KHÔNG vẽ mạng nhện chòm sao.
 * - Vùng trung tâm luôn thoáng sạch cho nội dung; khi cuộn chuột, các hạt ở rìa
 *   kéo dài nhẹ thành tia bước nhảy không gian (warp) theo tốc độ cuộn.
 * - Đổi sắc thái màu dịu theo từng section (progressRef 0..1).
 * - Tôn trọng prefers-reduced-motion: chỉ vẽ bầu trời sao tĩnh thưa.
 */

interface CosmicCanvasProps {
  progressRef: MutableRefObject<number>;
  velocityRef: MutableRefObject<number>;
}

interface StarParticle {
  x: number;
  y: number;
  z: number;
  pz: number;
  size: number;
  tintMix: number;
}

const SECTION_PALETTES: [[number, number, number], [number, number, number]][] = [
  [
    [233, 196, 106], // 1. Cổng KMA
    [193, 39, 45],
  ],
  [
    [233, 196, 106], // 2. Học tập
    [118, 169, 250],
  ],
  [
    [61, 170, 125], // 3. Thư viện
    [233, 196, 106],
  ],
  [
    [224, 58, 66], // 4. Battleground
    [243, 186, 84],
  ],
  [
    [143, 166, 196], // 5. Tin tức
    [61, 170, 125],
  ],
  [
    [233, 196, 106], // 6. Cộng đồng
    [214, 72, 86],
  ],
];

const STAR_COUNT = 46;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function createStar(spreadX: number, spreadY: number): StarParticle {
  const z = Math.random() * 980 + 120;
  return {
    x: (Math.random() - 0.5) * spreadX,
    y: (Math.random() - 0.5) * spreadY,
    z,
    pz: z,
    size: Math.random() * 1.15 + 0.45,
    tintMix: Math.random(),
  };
}

export default function CosmicCanvas({
  progressRef,
  velocityRef,
}: CosmicCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });

    const stars: StarParticle[] = Array.from({ length: STAR_COUNT }, () =>
      createStar(width * 1.9, height * 1.9),
    );

    let rafId = 0;

    function getInterpolatedColors(progress: number) {
      const scaled =
        Math.max(0, Math.min(1, progress)) * (SECTION_PALETTES.length - 1);
      const ia = Math.min(SECTION_PALETTES.length - 1, Math.floor(scaled));
      const ib = Math.min(SECTION_PALETTES.length - 1, ia + 1);
      const k = scaled - ia;

      const c1: [number, number, number] = [
        Math.round(lerp(SECTION_PALETTES[ia][0][0], SECTION_PALETTES[ib][0][0], k)),
        Math.round(lerp(SECTION_PALETTES[ia][0][1], SECTION_PALETTES[ib][0][1], k)),
        Math.round(lerp(SECTION_PALETTES[ia][0][2], SECTION_PALETTES[ib][0][2], k)),
      ];
      const c2: [number, number, number] = [
        Math.round(lerp(SECTION_PALETTES[ia][1][0], SECTION_PALETTES[ib][1][0], k)),
        Math.round(lerp(SECTION_PALETTES[ia][1][1], SECTION_PALETTES[ib][1][1], k)),
        Math.round(lerp(SECTION_PALETTES[ia][1][2], SECTION_PALETTES[ib][1][2], k)),
      ];
      return { c1, c2 };
    }

    function drawFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const progress = progressRef.current;
      const rawVel = velocityRef.current;
      const warpIntensity = reduced ? 0 : Math.min(Math.abs(rawVel) * 380, 1);
      const direction = rawVel >= 0 ? 1 : -1;
      const baseSpeed = reduced ? 0 : 0.45 + warpIntensity * 16;

      const { c1, c2 } = getInterpolatedColors(progress);

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.pz = s.z;
        s.z -= baseSpeed * direction;

        if (s.z <= 24) {
          s.x = (Math.random() - 0.5) * width * 1.9;
          s.y = (Math.random() - 0.5) * height * 1.9;
          s.z = 1080;
          s.pz = 1080;
        } else if (s.z > 1100) {
          s.x = (Math.random() - 0.5) * width * 1.9;
          s.y = (Math.random() - 0.5) * height * 1.9;
          s.z = 48;
          s.pz = 48;
        }

        const scale = 340 / s.z;
        const sx = cx + s.x * scale;
        const sy = cy + s.y * scale;

        if (sx < -30 || sx > width + 30 || sy < -30 || sy > height + 30) {
          continue;
        }

        // Làm dịu độ sáng ở vùng trung tâm để không gây rối chữ & card
        const distNorm = Math.hypot((sx - cx) / cx, (sy - cy) / cy);
        const centerFade = Math.min(1, 0.35 + distNorm * 0.72);
        const depthAlpha =
          Math.max(0.06, Math.min(0.48, (1 - s.z / 1100) * 0.55)) * centerFade;

        const r = Math.round(lerp(c1[0], c2[0], s.tintMix));
        const g = Math.round(lerp(c1[1], c2[1], s.tintMix));
        const b = Math.round(lerp(c1[2], c2[2], s.tintMix));

        // Khi cuộn mạnh, kéo dài thành tia warp mảnh ở 2 bên rìa
        if (warpIntensity > 0.08) {
          const prevScale =
            340 / Math.max(24, s.pz + baseSpeed * 1.8 * direction);
          const px = cx + s.x * prevScale;
          const py = cy + s.y * prevScale;

          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(depthAlpha * (0.45 + warpIntensity * 0.75)).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.7, s.size * scale * 0.42);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }

        const radius = Math.max(0.6, Math.min(2.1, s.size * scale * 0.45));
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${depthAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    }

    drawFrame();

    return () => {
      window.removeEventListener("resize", resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [progressRef, velocityRef]);

  return (
    <canvas
      ref={canvasRef}
      className="home-cosmic-canvas"
      aria-hidden="true"
    />
  );
}
