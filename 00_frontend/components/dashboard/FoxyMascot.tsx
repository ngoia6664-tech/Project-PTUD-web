"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FoxyReactDetail } from "@/lib/foxyReact";
import FoxyChatPanel, { type ChatRole } from "./FoxyChatPanel";
import manifestJson from "@/lib/foxy-manifest.json";
import "./foxy.css";

interface Frame {
  src: string;
  x: number;
  y: number;
  scale: number;
}
interface Manifest {
  canvas: { width: number; height: number; anchorX: number; groundY: number };
  clips: Record<string, {
    loop: boolean;
    frames: Frame[];
    sequence: { frame: number; durationMs: number }[];
  }>;
  transitions: Record<string, { clip: string; reverse: boolean }[]>;
}
const M = manifestJson as unknown as Manifest;

type Pose = "code" | "read" | "sleep";

const SLEEP_AFTER_MS = 60_000;
const DEFAULT_MSG: Record<FoxyReactDetail["kind"], string> = {
  success: "Xong rồi!",
  saved: "Đã lưu!",
  stamp: "Đã đóng dấu!",
  levelup: "Lên cấp rồi!",
  error: "Hmm, có lỗi rồi.",
  welcome: "Chào mừng quay lại!",
};
const STUDENT_SUGGESTIONS = ["Lịch thi mới nhất?", "Tuần này tôi học gì?", "Còn thiếu bao nhiêu tín chỉ?"];

export default function FoxyMascot({
  role = "student",
  suggestions = STUDENT_SUGGESTIONS,
}: {
  role?: ChatRole;
  suggestions?: string[];
} = {}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem("kma-foxy-collapsed");
        if (saved === "1") setCollapsed(true);
        else if (saved === "0") setCollapsed(false);
        else if (window.matchMedia("(max-width: 1023px)").matches) setCollapsed(true);
      } catch {
        // ignore storage errors
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("kma-foxy-collapsed", next ? "1" : "0"); } catch {}
      return next;
    });
  };
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false); // Foxy đang suy nghĩ hoặc đang gõ trả lời
  const [thinking, setThinking] = useState(false);
  const [asleep, setAsleep] = useState(false);
  // Panel chat báo trạng thái để Foxy đổi tư thế (gõ code khi đang chat)
  const onActivity = useCallback((s: { typing: boolean; busy: boolean; thinking: boolean }) => {
    setTyping(s.typing);
    setBusy(s.busy);
    setThinking(s.thinking);
    if (s.busy) setAsleep(false);
  }, []);
  const [react, setReact] = useState<(FoxyReactDetail & { id: number }) | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const desiredRef = useRef<Pose>("read");

  useEffect(() => {
    // Bình thường đọc sách; đang chat (gõ/nghĩ/trả lời) thì gõ code, im ~2,5s mới về đọc (đóng chat thì về ngay)
    const next: Pose = asleep && !react ? "sleep" : open && (typing || thinking || busy) ? "code" : "read";
    if (open && desiredRef.current === "code" && next === "read") {
      const t = setTimeout(() => { desiredRef.current = "read"; }, 2500);
      return () => clearTimeout(t);
    }
    desiredRef.current = next;
  }, [asleep, open, typing, thinking, busy, react]);

  // Phản ứng theo hành động thật: sự kiện mới nhất thắng, bong bóng tự ẩn sau ~3,2s (tạm dừng khi tab ẩn)
  useEffect(() => {
    const onReact = (e: Event) => {
      const d = (e as CustomEvent<FoxyReactDetail>).detail;
      if (!d?.kind) return;
      setAsleep(false);
      setReact((prev) => ({ ...d, id: (prev?.id ?? 0) + 1 }));
    };
    window.addEventListener("kma-foxy-react", onReact);
    return () => window.removeEventListener("kma-foxy-react", onReact);
  }, []);
  useEffect(() => {
    if (!react) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const arm = () => { t = setTimeout(() => setReact(null), 3200); };
    const onVis = () => { clearTimeout(t); if (!document.hidden) arm(); };
    if (!document.hidden) arm();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", onVis); };
  }, [react?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = useCallback(() => {
    setOpen(false);
    setTyping(false);
    btnRef.current?.focus();
  }, []);

  // Đếm 60s không tương tác thì ngủ; mọi tương tác thì đánh thức
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(t);
      t = setTimeout(() => setAsleep(true), SLEEP_AFTER_MS);
    };
    const onActivity = () => {
      setAsleep(false);
      arm();
    };
    const events = ["pointerdown", "pointermove", "keydown", "wheel"] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    arm();
    return () => {
      clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, onActivity));
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  // Trình phát: máy trạng thái theo manifest (chỉ ngồi: read/code/sleep nối bằng clip cầu, phát đảo chiều cho chiều ngược)
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const imgs = new Map<string, Promise<void>>();
    const loaded = new Map<string, HTMLImageElement>();
    const pending: { src: string; resolve: () => void }[] = [];
    const active = new Map<HTMLImageElement, () => void>();
    let dead = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let wake: (() => void) | undefined;
    let finishWait: (() => void) | undefined;
    let remainingMs = 0;
    let startedAt = 0;
    let cancelIdle = () => {};

    const pump = () => {
      while (!dead && !document.hidden && active.size < 4 && pending.length) {
        const request = pending.shift()!;
        const img = new Image();
        const finish = () => {
          img.onload = null;
          img.onerror = null;
          active.delete(img);
          request.resolve();
          pump();
        };
        active.set(img, finish);
        img.onload = () => {
          if (!dead) loaded.set(request.src, img);
          finish();
        };
        img.onerror = finish;
        img.src = request.src;
      }
    };

    const loadFrame = (src: string) => {
      if (dead) return Promise.resolve();
      let p = imgs.get(src);
      if (!p) {
        p = new Promise<void>((resolve) => pending.push({ src, resolve }));
        imgs.set(src, p);
        pump();
      }
      return p;
    };
    const loadClip = (c: string) =>
      Promise.all(M.clips[c].frames.map((f) => loadFrame(f.src)));

    const draw = (f: Frame) => {
      const img = loaded.get(f.src);
      if (!img) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      // V2 x/y already align the scaled sprite to anchorX/groundY.
      ctx.drawImage(img, Math.round(f.x), Math.round(f.y),
        Math.round(img.width * f.scale), Math.round(img.height * f.scale));
    };
    const resumeTimer = () => {
      if (dead || document.hidden || !finishWait) return;
      startedAt = performance.now();
      timer = setTimeout(() => {
        timer = undefined;
        const resolve = finishWait;
        finishWait = undefined;
        resolve?.();
      }, remainingMs);
    };
    const wait = (ms: number) => new Promise<void>((resolve) => {
      remainingMs = ms;
      finishWait = resolve;
      resumeTimer();
    });
    // Tab ẩn: tạm dừng cho tới khi hiện lại
    const whileHidden = () =>
      !dead && document.hidden ? new Promise<void>((r) => (wake = r)) : Promise.resolve();
    const onVis = () => {
      if (document.hidden) {
        if (timer !== undefined) {
          clearTimeout(timer);
          timer = undefined;
          remainingMs = Math.max(0, remainingMs - (performance.now() - startedAt));
        }
      } else {
        pump();
        wake?.();
        wake = undefined;
        resumeTimer();
      }
    };
    document.addEventListener("visibilitychange", onVis);

    const play = async (clip: string, reverse: boolean, cur: Pose) => {
      const definition = M.clips[clip];
      const sequence = definition.sequence.slice();
      if (reverse) sequence.reverse();
      await whileHidden();
      if (dead) return;
      await loadClip(clip);
      for (const step of sequence) {
        await whileHidden();
        if (dead || (definition.loop && desiredRef.current !== cur)) return;
        draw(definition.frames[step.frame]);
        await wait(step.durationMs);
      }
    };

    const first = M.clips.read.frames[M.clips.read.sequence[0].frame];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      await loadFrame(first.src);
      await whileHidden();
      if (dead) return;
      draw(first);
      if (reduced) return; // chỉ hiện khung đầu, không tải thêm, không animate
      const preload = async () => {
        for (const clip of ["code-read", "code", "read-sleep", "sleep"]) {
          if (dead) return;
          await loadClip(clip);
        }
      };
      if (window.requestIdleCallback) {
        const id = window.requestIdleCallback(() => void preload());
        cancelIdle = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(() => void preload(), 500);
        cancelIdle = () => window.clearTimeout(id);
      }
      let cur: Pose = "read";
      while (!dead) {
        const target = desiredRef.current;
        if (target !== cur) {
          for (const s of M.transitions[`${cur}->${target}`] ?? []) await play(s.clip, s.reverse, cur);
          cur = target;
        } else {
          await play(cur, false, cur);
        }
      }
    })();

    return () => {
      dead = true;
      cancelIdle();
      clearTimeout(timer);
      finishWait?.();
      wake?.();
      pending.splice(0).forEach((request) => request.resolve());
      for (const [img, finish] of active) {
        finish();
        img.removeAttribute("src");
      }
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <div className={`foxy-root${collapsed && !open ? " is-collapsed" : ""}`}>
      {open && <FoxyChatPanel role={role} suggestions={suggestions} onClose={close} onActivity={onActivity} />}
      {react && (
        <div key={react.id} className={`foxy-bubble foxy-bubble-${react.kind}`} role="status" aria-live="polite">
          <span className="foxy-bubble-icon" aria-hidden="true">
            {react.kind === "levelup" && <i /> }
          </span>
          <span className="foxy-bubble-text">{react.message ?? DEFAULT_MSG[react.kind]}</span>
        </div>
      )}
      <div className="foxy-dock">
        {!open && (
          <button
            type="button"
            className="foxy-collapse-tab"
            aria-label={collapsed ? "Mở rộng Foxy" : "Thu gọn Foxy sang mép phải"}
            title={collapsed ? "Mở rộng Foxy" : "Thu gọn Foxy"}
            onClick={toggleCollapsed}
          >
            {collapsed ? "‹" : "›"}
          </button>
        )}
        <button
          ref={btnRef}
          type="button"
          className="foxy-btn"
          aria-label={collapsed && !open ? "Mở rộng Foxy" : open ? "Đóng trò chuyện với Foxy" : "Mở trò chuyện với Foxy"}
          aria-expanded={open}
          onClick={() => {
            if (collapsed && !open) toggleCollapsed();
            else setOpen((v) => !v);
          }}
        >
          <canvas ref={canvasRef} width={M.canvas.width} height={M.canvas.height} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
