"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FoxyReactDetail } from "@/lib/foxyReact";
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

type Pose = "code" | "talk" | "read" | "sleep";

const SLEEP_AFTER_MS = 60_000;
const GREETING =
  "Mình là Foxy, trợ lý của KMA Overall. Mình chưa trả lời được câu hỏi tự do, nhưng có thể đưa bạn tới các mục sau:";
const DEFAULT_MSG: Record<FoxyReactDetail["kind"], string> = {
  success: "Xong rồi!",
  saved: "Đã lưu!",
  stamp: "Đã đóng dấu!",
  levelup: "Lên cấp rồi!",
  error: "Hmm, có lỗi rồi.",
  welcome: "Chào mừng quay lại!",
};
const QUICK_LINKS = [
  { href: "/dashboard/schedule", label: "Xem lịch học tuần" },
  { href: "/dashboard/study", label: "Tính GPA" },
  { href: "/dashboard/news", label: "Tin tức mới" },
  { href: "/dashboard/library", label: "Thư viện tài liệu" },
];

interface FoxyMascotProps {
  /** Hook point cho chat thật: truyền vào thì ô nhập được bật. Chưa có backend nên mặc định để trống. */
  onSend?: (text: string) => void;
}

export default function FoxyMascot({ onSend }: FoxyMascotProps) {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [asleep, setAsleep] = useState(false);
  // Click vào Foxy chỉ nói đúng một vòng rồi quay lại gõ code
  const [talking, setTalking] = useState(false);
  const [react, setReact] = useState<(FoxyReactDetail & { id: number }) | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const heroTriggerRef = useRef<HTMLButtonElement | null>(null);
  const desiredRef = useRef<Pose>("code");
  const preloadRef = useRef<(clip: string) => void>(() => {});

  useEffect(() => {
    const reactPose: Pose | null = react ? (react.kind === "stamp" ? "read" : "talk") : null;
    desiredRef.current = asleep && !react ? "sleep" : reactPose ?? (open && typing ? "read" : talking ? "talk" : "code");
  }, [asleep, open, typing, talking, react]);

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
    (heroTriggerRef.current ?? btnRef.current)?.focus();
    heroTriggerRef.current = null;
  }, []);

  useEffect(() => {
    const openFromHero = (event: Event) => {
      const trigger = (event as CustomEvent<{ trigger?: HTMLButtonElement }>).detail?.trigger;
      heroTriggerRef.current = trigger instanceof HTMLButtonElement ? trigger : null;
      setOpen(true);
      setTalking(true);
      setAsleep(false);
    };
    window.addEventListener("kma:foxy-open", openFromHero);
    return () => window.removeEventListener("kma:foxy-open", openFromHero);
  }, []);

  useEffect(() => {
    if (open && heroTriggerRef.current) {
      document.querySelector<HTMLAnchorElement>("#foxy-chat-panel a")?.focus();
    }
  }, [open]);

  // Talk clip chỉ tải khi mở panel lần đầu
  useEffect(() => {
    if (open || talking) preloadRef.current("talk");
  }, [open, talking]);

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

  // Trình phát: máy trạng thái theo manifest (đi qua tư thế đứng, clip đảo chiều cho ngồi -> đứng)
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
        if (dead || (definition.loop && clip !== "talk" && desiredRef.current !== cur)) return;
        draw(definition.frames[step.frame]);
        await wait(step.durationMs);
      }
    };

    const first = M.clips.code.frames[M.clips.code.sequence[0].frame];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      await loadFrame(first.src);
      await whileHidden();
      if (dead) return;
      draw(first);
      if (reduced) return; // chỉ hiện khung đầu, không tải thêm, không animate
      preloadRef.current = (c) => void loadClip(c);
      const preload = async () => {
        for (const clip of ["read", "sleep", "stand-code", "stand-read", "stand-sleep"]) {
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
      let cur: Pose = "code";
      while (!dead) {
        const target = desiredRef.current;
        if (target !== cur) {
          for (const s of M.transitions[`${cur}->${target}`] ?? []) await play(s.clip, s.reverse, cur);
          cur = target;
        } else {
          await play(cur, false, cur);
          // Nói xong một vòng thì tự về gõ code, không lặp lại
          if (cur === "talk" && !dead) {
            if (desiredRef.current === "talk") desiredRef.current = "code";
            setTalking(false);
          }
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
      preloadRef.current = () => {};
    };
  }, []);

  return (
    <div className="foxy-root">
      {open && (
        <div id="foxy-chat-panel" className="foxy-panel" role="dialog" aria-label="Trò chuyện với Foxy">
          <p className="foxy-msg">{GREETING}</p>
          <div className="foxy-actions">
            {QUICK_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="foxy-action" onClick={close}>
                {l.label}
              </Link>
            ))}
          </div>
          <input
            className="foxy-input"
            type="text"
            placeholder="Hỏi Foxy sẽ có sớm"
            aria-label="Câu hỏi cho Foxy"
            disabled={!onSend}
            onChange={(e) => setTyping(e.target.value.length > 0)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && onSend && e.currentTarget.value.trim()) {
                onSend(e.currentTarget.value.trim());
                e.currentTarget.value = "";
                setTyping(false);
              }
            }}
          />
        </div>
      )}
      {react && (
        <div key={react.id} className={`foxy-bubble foxy-bubble-${react.kind}`} role="status" aria-live="polite">
          <span className="foxy-bubble-icon" aria-hidden="true">
            {react.kind === "levelup" && <i /> }
          </span>
          <span className="foxy-bubble-text">{react.message ?? DEFAULT_MSG[react.kind]}</span>
        </div>
      )}
      <button
        ref={btnRef}
        type="button"
        className="foxy-btn"
        aria-label={open ? "Đóng trò chuyện với Foxy" : "Mở trò chuyện với Foxy"}
        aria-expanded={open}
        onClick={() => {
          heroTriggerRef.current = null;
          setOpen((v) => !v);
          setTalking(true);
        }}
      >
        <canvas ref={canvasRef} width={M.canvas.width} height={M.canvas.height} aria-hidden="true" />
      </button>
    </div>
  );
}
