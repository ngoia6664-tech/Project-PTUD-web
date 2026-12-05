"use client";

import { useEffect, useRef } from "react";
import data from "./foxy-auth-clips.json";

/* Foxy ngồi trên mép thanh tab. 4 clip: idle (đung chân), blink, glance (liếc phải rồi nhếch mép
   khi Đăng nhập -> Đăng ký), snap (búng code khi click / đăng ký thành công).
   - Mỗi clip có một lớp ảnh riêng, luôn gắn sẵn ảnh; chỉ bật/tắt lớp (không đổi background-image)
     nên không bị nháy trắng khi đổi clip.
   - Khi glance/snap đang chạy hoặc đang chờ, mọi yêu cầu tương tác mới bị bỏ qua: spam click hay
     đổi tab liên tục vẫn chỉ chạy đúng một lần, không hủy giữa chừng, không xếp hàng.
   Ẩn bằng CSS ở màn hẹp (xem .kma-foxy-auth). */
type Clip = {
  file: string;
  columns: number;
  rows: number;
  frameCount: number;
  durationsMs: number[];
  durationMs: number;
};
type Name = "idle" | "blink" | "glance" | "snap";
const NAMES: Name[] = ["idle", "blink", "glance", "snap"];
const clips = data.clips as Record<Name, Clip>;
const BASE = "/foxy-auth";
// Glance: sheet mới đã khóa đầu (đầu không đổi hình) nên không cần hòa ở khớp nào; thêm số khung vào đây nếu sheet sau này lại nhảy.
const JOINTS: number[] = [];
const FADE_MS = 80;
// Snap: vào ngay khi bấm (không chờ hết idle/blink), hòa khung đang hiện -> khung 0 của snap trong khung 0.
const SNAP_FX_FRAME = 5; // khung búng (tay bung ra): chữ KMA OVERALL + thẻ code bay ra + cú nảy
// [chữ, màu, x, y]: quỹ đạo theo px ở size 144 (CSS nhân theo --foxy-size)
const CARDS = [
  ["<kma/>", "", -30, -122],
  ["login()", "g", -28, -62],
  ["{ ok: true }", "r", 45, -122],
  ["0x4B4D41", "", 150, -126],
];

export default function AuthFoxy({ glanceKey, snapKey }: { glanceKey: number; snapKey: number }) {
  const layers = useRef<Record<Name, HTMLSpanElement | null>>({ idle: null, blink: null, glance: null, snap: null });
  const fx = useRef<HTMLSpanElement | null>(null); // lớp phụ của glance: khung sau, opacity theo tiến độ
  const pending = useRef<"glance" | "snap" | null>(null);
  const active = useRef<Name>("idle");
  const ready = useRef<Record<Name, boolean>>({ idle: false, blink: false, glance: false, snap: false });
  const seen = useRef({ glanceKey, snapKey });
  const code = useRef<HTMLSpanElement | null>(null);
  const btn = useRef<HTMLButtonElement | null>(null);

  const request = (a: "glance" | "snap") => {
    if (pending.current || active.current === "glance" || active.current === "snap") return;
    pending.current = a;
  };

  useEffect(() => {
    if (seen.current.glanceKey === glanceKey) return;
    seen.current.glanceKey = glanceKey;
    request("glance");
  }, [glanceKey]);
  useEffect(() => {
    if (seen.current.snapKey === snapKey) return;
    seen.current.snapKey = snapKey;
    request("snap");
  }, [snapKey]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let cancelled = false;
    let start: number | null = null;
    let cycles = 0;
    let last = "";
    let shown = { n: "idle" as Name, f: 0 }; // khung đang hiện (để hòa vào snap)
    let from: { n: Name; f: number } | null = null;
    let fxOn = false;

    const load = (n: Name) => {
      const im = new Image();
      im.src = `${BASE}/${clips[n].file}`;
      return im
        .decode()
        .then(() => {
          ready.current[n] = true;
        })
        .catch(() => {});
    };
    // idle + blink tải ngay; glance/snap tải khi rảnh. Chưa tải xong thì yêu cầu vẫn chờ, không hiện nửa chừng.
    const rest = () => {
      load("glance");
      load("snap");
    };
    const idleCb = (window as unknown as { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback;
    if (idleCb) idleCb(rest);
    else setTimeout(rest, 1500);

    const pos = (c: Clip, f: number) => {
      const x = c.columns > 1 ? ((f % c.columns) / (c.columns - 1)) * 100 : 0;
      const y = c.rows > 1 ? (Math.floor(f / c.columns) / (c.rows - 1)) * 100 : 0;
      return `${x}% ${y}%`;
    };
    // t = ms đã chạy trong khung f (chỉ dùng để hòa khung ở glance)
    const draw = (n: Name, f: number, t = FADE_MS) => {
      if (!(n === "snap" && from)) shown = { n, f };
      const blend = n === "glance" && JOINTS.includes(f) && t < FADE_MS;
      const ghost = n === "snap" && f === 0 && from ? from : null;
      const a = blend ? Math.round((t / FADE_MS) * 20) / 20 : 1;
      const sa = ghost ? Math.min(1, Math.round((t / clips.snap.durationsMs[0]) * 20) / 20) : 1;
      const key = `${n}:${f}:${blend ? a : 1}:${ghost ? sa : 1}`;
      if (key === last) return;
      last = key;
      if (!ghost) from = null;
      const c = clips[n];
      const el = layers.current[n];
      if (!el) return;
      el.style.backgroundPosition = pos(c, blend ? f - 1 : f);
      el.style.opacity = n === "snap" ? String(sa) : "1";
      if (ghost) {
        const g = layers.current[ghost.n];
        if (g) g.style.backgroundPosition = pos(clips[ghost.n], ghost.f);
      }
      const o = fx.current;
      if (o) {
        o.style.visibility = blend ? "visible" : "hidden";
        if (blend) {
          o.style.backgroundPosition = pos(c, f);
          o.style.opacity = String(a);
        }
      }
      for (const k of NAMES) {
        const l = layers.current[k];
        if (l) l.style.visibility = k === n || (ghost && k === ghost.n) ? "visible" : "hidden";
      }
    };
    const next = (): Name => {
      const a = pending.current;
      if (a && ready.current[a]) {
        pending.current = null;
        cycles = 0;
        return a;
      }
      if (active.current !== "idle") {
        cycles = 0;
        return "idle";
      }
      if (++cycles >= 3) {
        cycles = 0;
        return "blink";
      }
      return "idle";
    };
    const tick = (now: number) => {
      if (cancelled) return;
      if (document.hidden || reduced.matches) {
        start = null;
        pending.current = null;
        active.current = "idle";
        from = null;
        draw("idle", 0);
      } else {
        if (start === null) start = now;
        let el = now - start;
        let c = clips[active.current];
        const a = active.current;
        if (pending.current === "snap" && ready.current.snap && (a === "idle" || a === "blink")) {
          from = shown; // chen ngang idle/blink, hòa từ khung đang hiện
          pending.current = null;
          cycles = 0;
          active.current = "snap";
          c = clips.snap;
          start = now;
          el = 0;
        }
        if (el >= c.durationMs) {
          active.current = next();
          c = clips[active.current];
          start = now;
          el = 0;
        }
        let f = 0;
        while (f < c.durationsMs.length - 1 && el >= c.durationsMs[f]) el -= c.durationsMs[f++];
        draw(active.current, f, el);
        const box = code.current;
        if (box) {
          if (active.current === "snap" && f >= SNAP_FX_FRAME && !fxOn) {
            fxOn = true;
            box.classList.remove("is-on");
            void box.offsetWidth; // chạy lại animation CSS
            box.classList.add("is-on");
            const b = btn.current;
            if (b) {
              const up = -(b.offsetHeight * 5) / 144; // nảy ~5px ở size 144
              b.animate([{ transform: "translateY(0)" }, { transform: `translateY(${up}px)` }, { transform: "translateY(0)" }], {
                duration: 140,
                easing: "ease-out",
              });
            }
          } else if (active.current !== "snap" && fxOn) {
            // Clip snap (~1,4s) ngắn hơn hiệu ứng chữ (~1,9s): KHÔNG gỡ is-on ở đây, để chữ mờ dần tới hết thay vì biến mất đột ngột.
            fxOn = false;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };

    draw("idle", 0);
    Promise.all([load("idle"), load("blink")]).then(() => {
      if (!cancelled) raf = requestAnimationFrame(tick);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <button ref={btn} type="button" className="kma-foxy-auth" aria-label="Foxy" tabIndex={-1} onClick={() => request("snap")}>
      {NAMES.map((n) => (
        <span
          key={n}
          ref={(el) => {
            layers.current[n] = el;
          }}
          aria-hidden="true"
          className="kma-foxy-auth-sprite"
          style={{
            backgroundImage: `url("${BASE}/${clips[n].file}")`,
            backgroundSize: `${clips[n].columns * 100}% ${clips[n].rows * 100}%`,
            visibility: n === "idle" ? "visible" : "hidden",
          }}
        />
      ))}
      <span
        ref={fx}
        aria-hidden="true"
        className="kma-foxy-auth-sprite"
        style={{
          backgroundImage: `url("${BASE}/${clips.glance.file}")`,
          backgroundSize: `${clips.glance.columns * 100}% ${clips.glance.rows * 100}%`,
          visibility: "hidden",
        }}
      />
      <span ref={code} aria-hidden="true" className="kma-foxy-auth-code">
        <i className="kma-foxy-auth-flash" />
        {CARDS.map(([t, c, x, y], i) => (
          <b key={t} className={`kma-foxy-auth-ck ${c}`} style={{ "--x": x, "--y": y, animationDelay: `${60 + i * 60}ms` } as React.CSSProperties}>
            {t}
          </b>
        ))}
        <b className="kma-foxy-auth-kw">
          KMA <b>OVERALL</b>
        </b>
      </span>
    </button>
  );
}
