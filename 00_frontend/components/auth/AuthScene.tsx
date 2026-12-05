"use client";

import { useEffect, useRef, useState } from "react";

/* Nền pixel toàn trang đăng nhập, MỘT svg liền: cửa sổ đêm + cổng trường + 2 lớp đồi.
   Lưới 480x300, mỗi đơn vị = 1 "điểm ảnh". Đồi chạy liền qua cả hai nửa, màu đổi dần
   từ đỏ sẫm sang be theo trục ngang nên chỗ giao đỏ/kem không còn đường cắt. */
const W = 480;
const H = 300;
const GATE_CX = 240; // tâm cổng khi vẽ; được dịch tới tâm khiên bằng biến gx

function runs(fn: (x: number) => number, from: number, to: number) {
  const out: { x: number; w: number; y: number }[] = [];
  for (let x = from; x < to; x++) {
    const y = fn(x);
    const last = out[out.length - 1];
    if (last && last.y === y) last.w++;
    else out.push({ x, w: 1, y });
  }
  return out;
}

const farHill = (x: number) =>
  Math.round(220 + 10 * Math.sin(x / 34) + 6 * Math.sin(x / 14 + 1) + 1.5 * Math.sin(x / 5.3));
const nearHill = (x: number) =>
  Math.round(256 + 8 * Math.sin(x / 46 + 2) + 4 * Math.sin(x / 18) + 1.2 * Math.sin(x / 4.1));

// dư 2 bên để lớp đồi trôi theo chuột không lộ mép
const far = runs(farHill, -16, W + 16);
const near = runs(nearHill, -16, W + 16);

const farStops = ["#4a0a12", "#611019", "#8f2a30", "#c88f78", "#e3cfae", "#eadcc2"];
const nearStops = ["#2b060b", "#3d0a10", "#6a1d22", "#a77358", "#d3b98f", "#e2cfae"];
const crenels = [204, 210, 216, 222, 256, 262, 268, 274];

export default function AuthScene() {
  const ref = useRef<HTMLDivElement>(null);
  // vis: bề rộng nhìn thấy (đơn vị lưới); gx: dịch ngang để cổng nằm dưới khiên (28% bề ngang)
  const [view, setView] = useState({ vis: W, gx: W * 0.28 });

  useEffect(() => {
    const calc = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const s = Math.max(vw / W, vh / H); // "slice": phủ kín, cắt phần thừa bên phải
      setView({ vis: Math.min(W, vw / s), gx: (0.28 * vw) / s });
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, []);

  // Đồi xa/gần trôi lệch nhau theo chuột (bỏ qua khi người dùng giảm chuyển động)
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: MouseEvent) => {
      el.style.setProperty("--sx", String((e.clientX / window.innerWidth - 0.5) * 2));
    };
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);

  const { vis, gx } = view;
  const stops = (c: string[]) =>
    c.map((v, i) => <stop key={i} offset={i / (c.length - 1)} stopColor={v} />);

  return (
    <div ref={ref} className="kma-portal-scene" aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMinYMax slice" shapeRendering="crispEdges">
        <defs>
          <linearGradient id="kpHillFar" gradientUnits="userSpaceOnUse" x1="0" x2={vis} y1="0" y2="0">
            {stops(farStops)}
          </linearGradient>
          <linearGradient id="kpHillNear" gradientUnits="userSpaceOnUse" x1="0" x2={vis} y1="0" y2="0">
            {stops(nearStops)}
          </linearGradient>
          {/* cửa sổ chỉ nằm ở phần đỏ, mờ dần trước khi sang kem */}
          <linearGradient id="kpScFadeX" gradientUnits="userSpaceOnUse" x1={vis * 0.42} x2={vis * 0.62} y1="0" y2="0">
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="kpScSkyMask" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <rect width={W} height={H} fill="url(#kpScFadeX)" />
          </mask>
        </defs>

        <g mask="url(#kpScSkyMask)">
          {/* Cửa sổ đêm: thanh chia ô rất mờ */}
          <g className="kma-scene-window" fill="#1c0407" opacity="0.22">
            <rect x={gx - 4} y="0" width="5" height="208" />
            <rect x="0" y="104" width={W} height="5" />
          </g>
        </g>

        {/* Lớp xa + cổng trường */}
        <g className="kma-scene-far">
          {far.map((r, i) => (
            <rect key={i} x={r.x} y={r.y} width={r.w} height={H - r.y} fill="url(#kpHillFar)" />
          ))}
          <g className="kma-scene-gate" transform={`translate(${gx - GATE_CX} 28)`}>
            <g fill="#36080f">
              <rect x="204" y="180" width="20" height="68" />
              <rect x="256" y="180" width="20" height="68" />
              <rect x="224" y="208" width="32" height="40" />
              {crenels.map((x) => (
                <rect key={x} x={x} y="174" width="4" height="6" />
              ))}
              <rect x="210" y="168" width="8" height="6" />
              <rect x="262" y="168" width="8" height="6" />
              <rect x="236" y="200" width="8" height="8" />
            </g>
            <rect x="232" y="220" width="16" height="28" fill="#1a0307" />
            <rect x="234" y="226" width="12" height="22" fill="#e9c46a" opacity="0.32" />
            <rect x="236" y="222" width="8" height="4" fill="#e9c46a" opacity="0.32" />
            <rect x="228" y="246" width="24" height="2" fill="#4a0a12" />
            <rect x="226" y="248" width="28" height="2" fill="#4a0a12" />
            <g className="kma-scene-lamp" fill="#e9c46a" opacity="0.7">
              <rect x="210" y="192" width="4" height="6" />
              <rect x="210" y="204" width="4" height="4" />
              <rect x="266" y="192" width="4" height="6" />
              <rect x="266" y="204" width="4" height="4" />
              <rect x="238" y="208" width="4" height="4" />
            </g>
          </g>
        </g>

        {/* Lớp gần */}
        <g className="kma-scene-near">
          {near.map((r, i) => (
            <rect key={i} x={r.x} y={r.y} width={r.w} height={H - r.y} fill="url(#kpHillNear)" />
          ))}
        </g>
      </svg>
    </div>
  );
}
