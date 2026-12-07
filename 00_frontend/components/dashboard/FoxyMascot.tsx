"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FoxyReactDetail } from "@/lib/foxyReact";
import { FOXY_GREETING, foxyReply, type FoxyAnswer } from "@/lib/foxyChat";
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
interface ChatMsg {
  id: number;
  role: "user" | "foxy";
  text: string;
  shown: number; // số ký tự đã hiện (Foxy gõ dần)
  links?: FoxyAnswer["links"];
}

export default function FoxyMascot({
  greeting = FOXY_GREETING,
  reply = foxyReply,
  placeholder = "Hỏi Foxy về lịch học, GPA, tài liệu…",
}: {
  greeting?: FoxyAnswer;
  reply?: (input: string) => FoxyAnswer;
  placeholder?: string;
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
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const idRef = useRef(0);
  const [asleep, setAsleep] = useState(false);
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

  // Lời chào đầu tiên khi mở panel lần đầu; dọn timer khi rời trang
  useEffect(() => {
    if (open && messages.length === 0) {
      const g = greeting;
      setMessages([{ id: ++idRef.current, role: "foxy", text: g.text, shown: g.text.length, links: g.links }]);
    }
    if (open) setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, thinking]);

  const send = useCallback((raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMessages((m) => [...m, { id: ++idRef.current, role: "user", text, shown: text.length }]);
    setDraft("");
    setTyping(false);
    setBusy(true);
    setThinking(true);
    setAsleep(false);
    // Foxy "suy nghĩ" một nhịp rồi mới trả lời; câu dài thì nghĩ lâu hơn một chút
    const wait = reduced ? 250 : 650 + Math.min(text.length * 18, 600) + Math.random() * 450;
    timers.current.push(setTimeout(() => {
      const ans = reply(text);
      const id = ++idRef.current;
      setThinking(false);
      setMessages((m) => [...m, { id, role: "foxy", text: ans.text, shown: reduced ? ans.text.length : 0, links: ans.links }]);
      if (reduced) { setBusy(false); return; }
      let n = 0;
      const step = ans.text.length > 140 ? 3 : 2;
      const tick = () => {
        n = Math.min(ans.text.length, n + step);
        setMessages((m) => m.map((x) => (x.id === id ? { ...x, shown: n } : x)));
        if (n >= ans.text.length) { setBusy(false); setTimeout(() => inputRef.current?.focus(), 0); return; }
        timers.current.push(setTimeout(tick, 26));
      };
      timers.current.push(setTimeout(tick, 120));
    }, wait));
  }, [busy, reply]);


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
      {open && (
        <div id="foxy-chat-panel" className="foxy-panel" role="dialog" aria-label="Trò chuyện với Foxy">
          <div className="foxy-head">
            <span className="foxy-avatar" aria-hidden="true" />
            <span className="foxy-head-text">
              <b>Foxy</b>
              <small>{thinking ? "đang suy nghĩ…" : busy ? "đang trả lời…" : "trợ lý KMA Overall"}</small>
            </span>
            <button type="button" className="foxy-close" onClick={close} aria-label="Đóng trò chuyện">×</button>
          </div>
          <div className="foxy-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions">
            {messages.map((m) => {
              const done = m.shown >= m.text.length;
              return (
                <div key={m.id} className={`foxy-row foxy-row-${m.role}`}>
                  {m.role === "foxy" && <span className="foxy-avatar foxy-avatar-sm" aria-hidden="true" />}
                  <div className="foxy-line">
                    <p className="foxy-text">
                      <span className="foxy-sr">{done ? m.text : ""}</span>
                      <span aria-hidden={m.role === "foxy" && !done ? "true" : undefined}>{m.text.slice(0, m.shown)}</span>
                      {!done && <i className="foxy-caret" aria-hidden="true" />}
                    </p>
                    {done && m.links && (
                      <div className="foxy-actions">
                        {m.links.map((l) => (
                          <Link key={l.href} href={l.href} className="foxy-action" onClick={close}>
                            {l.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {thinking && (
              <div className="foxy-row foxy-row-foxy" aria-hidden="true">
                <span className="foxy-avatar foxy-avatar-sm" />
                <div className="foxy-line foxy-thinking"><i /><i /><i /></div>
              </div>
            )}
          </div>
          <form
            className="foxy-form"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <input
              ref={inputRef}
              className="foxy-input"
              type="text"
              placeholder={busy ? "Foxy đang trả lời…" : placeholder}
              aria-label="Câu hỏi cho Foxy"
              value={draft}
              maxLength={300}
              disabled={busy}
              onChange={(e) => {
                setDraft(e.target.value);
                setTyping(e.target.value.length > 0);
              }}
            />
            <button type="submit" className="foxy-send" disabled={busy || !draft.trim()} aria-label="Gửi">
              Gửi
            </button>
          </form>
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
