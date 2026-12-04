"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./student-journey.css";
import { useJourneySemesters, type JourneyStatus } from "./useJourneySemesters";

const STEP_X = 148;
const PLATFORM_HALF = 60; // Includes the selected platform's outline.
const CAMERA_PAD = 20;
const START_X = PLATFORM_HALF + CAMERA_PAD;
const SPEED = 220;
const JUMP_V = -340;
const GRAVITY = 980;
const ICONS = ["ico-book", "ico-laptop", "ico-chip", "ico-server", "ico-cap"];
const STATUS_TEXT: Record<JourneyStatus, string> = { done: "đã hoàn thành", current: "đang học", future: "chưa mở" };
const NO_COURSE_DATA = "Chưa có dữ liệu môn học";
const EMOTE_TEXT: Record<JourneyStatus, string> = { done: "✓ Đã qua", current: "Đang học", future: "Sắp tới" };
const DUST_COLORS = ["#9AD666", "#FFD979", "#F5E8D3", "#67B354", "#D8A63C"];
const K_LEFT = ["a", "A", "ArrowLeft"];
const K_RIGHT = ["d", "D", "ArrowRight"];

export default function StudentJourney() {
  const { semesters, isDemoData } = useJourneySemesters();
  const currentIdx = Math.max(0, semesters.findIndex((s) => s.status === "current"));
  const [selected, setSelected] = useState(currentIdx);
  const [fullscreen, setFullscreen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  const panelRef = useRef<HTMLElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const vpRef = useRef<HTMLDivElement>(null);
  const actorRef = useRef<HTMLDivElement>(null);
  const spriteRef = useRef<HTMLDivElement>(null);
  const groundRef = useRef<HTMLDivElement>(null);

  // Trạng thái vật lý nằm trong ref: không render lại React mỗi frame.
  const sim = useRef({
    x: START_X + currentIdx * STEP_X, y: 0, vx: 0, vy: 0, facing: 1, onGround: true, phase: 0,
    camX: 0, follow: true, target: null as number | null, left: false, right: false, selected: currentIdx,
  });
  const n = semesters.length;
  const worldW = START_X + Math.max(0, n - 1) * STEP_X + PLATFORM_HALF;

  const goTo = useCallback((idx: number) => {
    sim.current.target = START_X + idx * STEP_X;
    sim.current.follow = true;
    sim.current.selected = idx;
    setSelected(idx);
  }, []);

  // Vòng lặp: chỉ chạy khi panel nhìn thấy và tab không bị ẩn.
  useLayoutEffect(() => {
    const panel = panelRef.current, world = worldRef.current, vp = vpRef.current;
    const actor = actorRef.current, sprite = spriteRef.current, ground = groundRef.current;
    if (!panel || !world || !vp || !actor || !sprite || !ground || n === 0) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nodes = world.querySelectorAll<HTMLButtonElement>(".sem-node");
    const s = sim.current;
    let raf = 0, last = 0, inView = true, cameraWidth = 0;
    let tx: number | null = null;

    const updateCamera = (dt: number) => {
      const vpW = vp.clientWidth;
      if (!vpW) return;
      const rightPad = Number.parseFloat(getComputedStyle(vp).getPropertyValue("--j-camera-right"));
      const viewRight = vpW - rightPad;
      const paddedWorldW = worldW + rightPad;
      const resized = cameraWidth !== vpW;
      const resting = s.vx === 0 && s.target === null && s.onGround && tx === null;
      cameraWidth = vpW;
      if (paddedWorldW <= vpW) {
        // Negative camera coordinates center the entire road between the overlays' safe margins.
        s.camX = (paddedWorldW - vpW) / 2;
      } else {
        // End the scroll range in a gap, so its left edge never bisects a platform at rest.
        const maxCam = Math.ceil((paddedWorldW - vpW) / STEP_X) * STEP_X;
        const safeW = Math.max(PLATFORM_HALF * 2, viewRight - CAMERA_PAD);
        const desired = s.follow ? s.x - CAMERA_PAD - safeW * 0.45 : s.camX;
        const target = Math.max(0, Math.min(maxCam, Math.round(desired / STEP_X) * STEP_X));
        if (resized || reduced || Math.abs(target - s.camX) < 0.5) s.camX = target;
        else if (s.follow || resting) s.camX += (target - s.camX) * Math.min(1, dt * 8);
        s.camX = Math.max(0, Math.min(maxCam, s.camX));
        if (s.follow) {
          const platformX = s.target === null ? START_X + s.selected * STEP_X : s.x;
          const focusLeft = Math.min(s.x, platformX);
          const focusRight = Math.max(s.x, platformX);
          s.camX = Math.max(
            Math.max(0, focusRight + PLATFORM_HALF - viewRight),
            Math.min(s.camX, Math.max(0, focusLeft - PLATFORM_HALF - CAMERA_PAD)),
          );
        }
      }
      const cameraPixel = Math.round(s.camX);
      world.style.transform = `translate3d(${-cameraPixel}px,0,0)`;
      ground.style.backgroundPosition = `${-cameraPixel}px bottom`;
      // A scrolling road may exceed the panel; show only whole edge platforms once it settles.
      const standingIdx = Math.max(0, Math.min(n - 1, Math.round((s.x - START_X) / STEP_X)));
      nodes.forEach((node, i) => {
        const x = START_X + i * STEP_X - cameraPixel;
        const protectedPlatform = i === standingIdx || i === s.selected;
        node.style.visibility = resting && !protectedPlatform && (x - PLATFORM_HALF < 0 || x + PLATFORM_HALF > viewRight) ? "hidden" : "";
      });
    };

    updateCamera(0);
    actor.style.transform = `translate3d(${Math.round(s.x)}px,${Math.round(s.y)}px,0)`;

    const dust = (x: number) => {
      if (reduced) return;
      for (let i = 0; i < 5; i++) {
        const p = document.createElement("span");
        p.className = "land-dust";
        p.style.left = `${x + (i - 2) * 5}px`;
        p.style.background = DUST_COLORS[i];
        p.style.setProperty("--dx", `${((i - 2) * 11 + (Math.random() - 0.5) * 8).toFixed(0)}px`);
        p.style.setProperty("--dy", `${(-10 - Math.random() * 14).toFixed(0)}px`);
        p.addEventListener("animationend", () => p.remove(), { once: true });
        world.appendChild(p);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (s.left) { s.vx = -SPEED; s.facing = -1; s.target = null; s.follow = true; }
      else if (s.right) { s.vx = SPEED; s.facing = 1; s.target = null; s.follow = true; }
      else if (s.target !== null) {
        const diff = s.target - s.x;
        if (Math.abs(diff) < 6) { s.x = s.target; s.vx = 0; s.target = null; }
        else { s.vx = Math.sign(diff) * SPEED; s.facing = Math.sign(diff); }
      } else { s.vx *= 0.72; if (Math.abs(s.vx) < 3) s.vx = 0; }

      const was = s.onGround;
      s.x = Math.max(START_X - 18, Math.min(START_X + (n - 1) * STEP_X + 18, s.x + s.vx * dt));
      s.vy += GRAVITY * dt;
      s.y += s.vy * dt;
      if (s.y >= 0) { s.y = 0; s.vy = 0; s.onGround = true; if (!was) dust(s.x); }

      const walking = s.onGround && Math.abs(s.vx) > 12;
      s.phase = walking ? s.phase + dt * 10 : 0;
      let row = 0, col = 0;
      if (!s.onGround) { row = 2; col = s.vy < -140 ? 1 : s.vy < 80 ? 2 : 3; }
      else if (walking) { row = 1; col = Math.floor(s.phase) % 4; }

      if (s.target === null) {
        let best = s.selected, bestD = Infinity;
        for (let i = 0; i < n; i++) {
          const d = Math.abs(s.x - (START_X + i * STEP_X));
          if (d < bestD) { bestD = d; best = i; }
        }
        if (best !== s.selected && bestD < 64) { s.selected = best; setSelected(best); }
      }

      updateCamera(dt);
      actor.style.transform = `translate3d(${Math.round(s.x)}px,${Math.round(s.y)}px,0)`;
      sprite.style.transform = `scaleX(${s.facing})`;
      sprite.style.backgroundPosition = `${(col * 100) / 3}% ${(row * 100) / 2}%`;
      raf = requestAnimationFrame(tick);
    };

    const sync = () => {
      const should = inView && !document.hidden;
      if (should && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
      else if (!should && raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); });
    io.observe(panel);
    document.addEventListener("visibilitychange", sync);
    sync();

    // Vuốt ngang trên màn hình cảm ứng để cuộn thế giới.
    const ts = (e: TouchEvent) => { tx = e.touches[0].clientX; };
    const tm = (e: TouchEvent) => {
      if (tx === null) return;
      s.camX -= e.touches[0].clientX - tx;
      tx = e.touches[0].clientX;
      s.follow = false;
    };
    const te = () => { tx = null; };
    vp.addEventListener("touchstart", ts, { passive: true });
    vp.addEventListener("touchmove", tm, { passive: true });
    vp.addEventListener("touchend", te);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      vp.removeEventListener("touchstart", ts);
      vp.removeEventListener("touchmove", tm);
      vp.removeEventListener("touchend", te);
    };
  }, [n, worldW]);

  // Esc thoát phóng to (chỉ khi panel đang phóng to).
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  // Phím J: nhảy nhanh vào hành trình (bỏ qua khi đang gõ chữ hoặc có phím bổ trợ).
  useEffect(() => {
    const onJ = (e: KeyboardEvent) => {
      if ((e.key !== "j" && e.key !== "J") || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const panel = panelRef.current;
      if (!panel) return;
      e.preventDefault();
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    };
    window.addEventListener("keydown", onJ);
    return () => window.removeEventListener("keydown", onJ);
  }, []);

  // Phím chỉ được xử lý khi focus nằm trong panel (onKeyDown của chính panel).
  const onKeyDown = (e: React.KeyboardEvent) => {
    const s = sim.current;
    const onPanel = e.target === e.currentTarget; // Space/Enter trên nút/link giữ nguyên hành vi mặc định
    // Đang focus hành trình thì không để phím cuộn trang bên ngoài.
    if (onPanel && ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key)) e.preventDefault();
    if (e.key === "Escape") {
      if (fullscreen) return; // đã có listener riêng để thu nhỏ, giữ focus
      setDetailOpen(false);
      panelRef.current?.blur(); // Esc thoát focus, trả phím về trang
      return;
    }
    if (K_LEFT.includes(e.key)) { e.preventDefault(); s.left = true; }
    else if (K_RIGHT.includes(e.key)) { e.preventDefault(); s.right = true; }
    else if (e.code === "Space" && onPanel) {
      e.preventDefault();
      if (s.onGround) { s.vy = JUMP_V; s.onGround = false; }
    } else if ((e.key === "e" || e.key === "E") && onPanel) { e.preventDefault(); setDetailOpen(true); }
  };
  const onKeyUp = (e: React.KeyboardEvent) => {
    if (K_LEFT.includes(e.key)) sim.current.left = false;
    if (K_RIGHT.includes(e.key)) sim.current.right = false;
  };
  const releaseKeys = () => { sim.current.left = sim.current.right = false; };

  if (n === 0) return null;
  const sem = semesters[Math.min(selected, n - 1)];

  return (
    <section
      ref={panelRef}
      className={`journey-panel${fullscreen ? " is-fullscreen" : ""}`}
      tabIndex={0}
      aria-label="Hành trình sinh viên. Dùng phím A, D hoặc mũi tên để di chuyển, Space để nhảy, E để xem học kỳ."
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={releaseKeys}
    >
      <div className="sky-decor" aria-hidden="true">
        <div className="pixel-cloud" style={{ top: 22, left: 0, width: 58 }} />
        <div className="pixel-cloud pixel-cloud--mid" style={{ top: 38, left: 0, width: 46 }} />
        <div className="pixel-cloud pixel-cloud--slow" style={{ top: 18, left: 0, width: 52 }} />
        <div className="night-stars">
          {[[18, "22%", 0], [32, "36%", 0.6], [16, "55%", 1.1], [28, "68%", 0.3], [42, "78%", 1.5]].map(([t, l, d]) => (
            <span key={String(l)} className="pixel-star" style={{ top: t, left: l, animationDelay: `${d}s` }} />
          ))}
          <span className="shooting-star" />
        </div>
      </div>

      <div className="journey-heading">
        <div>
          <h2>Hành trình sinh viên</h2>
          <p>Theo dõi tiến độ học tập và các cột mốc trong chương trình đào tạo.</p>
          {isDemoData && <span className="demo-tag">Dữ liệu mẫu</span>}
        </div>
      </div>

      <div className="journey-hud">
        <span className="hud-pill"><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> Di chuyển</span>
        <span className="hud-pill"><kbd>Space</kbd> Nhảy</span>
        <span className="hud-pill"><kbd>E</kbd> Xem học kỳ</span>
        <span className="hud-pill"><kbd>J</kbd> Vào · <kbd>Esc</kbd> Thoát</span>
        <button type="button" className="hud-btn" onClick={() => goTo(currentIdx)}>Về kỳ hiện tại</button>
        <button type="button" className="hud-btn" aria-pressed={fullscreen} onClick={() => setFullscreen((v) => !v)}>
          {fullscreen ? "Thu nhỏ" : "Phóng to"}
        </button>
      </div>

      <div ref={vpRef} className="journey-viewport">
        <div ref={worldRef} className="journey-world" style={{ width: `calc(${worldW}px + var(--j-camera-right))` }}>
          <div className="journey-rail" style={{ left: START_X, width: Math.max(0, n - 1) * STEP_X }} />
          {semesters.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`sem-node sem-node--${s.status}${i === selected ? " is-selected" : ""}`}
              style={{ left: START_X + i * STEP_X }}
              data-courses={s.courseCount === 0 ? NO_COURSE_DATA : `${s.courseCount} môn • ${s.credits} TC`}
              aria-label={`${s.label}, ${STATUS_TEXT[s.status]}, ${s.courseCount === 0 ? NO_COURSE_DATA : `${s.courseCount} môn`}`}
              aria-pressed={i === selected}
              tabIndex={-1}
              onClick={() => { goTo(i); setDetailOpen(true); }}
            >
              <div className="sem-icon-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/assets/pixel/${ICONS[i % ICONS.length]}.webp`} alt="" />
              </div>
              <div className="sem-platform">
                <span>{s.label}</span>
                <span className="sem-status-dot" aria-hidden="true">
                  {s.status === "done" && (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"><path d="M20 6 9 17l-5-5" /></svg>
                  )}
                  {s.status === "future" && (
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                  )}
                </span>
              </div>
            </button>
          ))}
          <div ref={actorRef} className="player-actor">
            <span className={`player-emote player-emote--${sem.status}`}>{EMOTE_TEXT[sem.status]}</span>
            <div className="player-shadow" />
            <div ref={spriteRef} className="player-sprite" role="img" aria-label="Nhân vật sinh viên" />
          </div>
        </div>
      </div>

      <div ref={groundRef} className="journey-ground" aria-hidden="true" />

      <aside className={`sem-info-card${detailOpen ? " is-open" : ""}`}>
        <div className="sem-info-head">
          <span>{sem.label} ({STATUS_TEXT[sem.status]})</span>
          <button type="button" className="sem-info-close" aria-label="Đóng chi tiết" onClick={() => setDetailOpen(false)}>×</button>
        </div>
        <div className="sem-info-body">
          {sem.courseCount === 0 ? <div>{NO_COURSE_DATA}</div> : (
            <>
              <div>Số tín chỉ: <strong>{sem.credits}</strong></div>
              <div>Đã tích lũy: <strong>{sem.earnedCredits} / {sem.credits}</strong></div>
              <div>Tiến độ: <strong>{sem.progressPct}%</strong></div>
              <div className="sem-bar" role="progressbar" aria-valuenow={sem.progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ học kỳ">
                <div className="sem-bar-fill" style={{ width: `${sem.progressPct}%` }} />
              </div>
            </>
          )}
        </div>
        <Link href="/dashboard/curriculum" className="sem-info-foot">Xem chi tiết ›</Link>
      </aside>

      <div className="j-sr-only" role="status" aria-live="polite">
        {sem.label} {STATUS_TEXT[sem.status]}, {sem.courseCount === 0 ? NO_COURSE_DATA : `${sem.credits} tín chỉ, ${sem.courseCount} môn, tiến độ ${sem.progressPct}%`}.
      </div>
    </section>
  );
}
