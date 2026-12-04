"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, KeyRound } from "lucide-react";
import { type GradesSummaryData } from "./OverviewStats";
import { MOCK_CURRICULUM_RESPONSE, MOCK_STUDENT, TOTAL_PROGRAM_CREDITS } from "@/lib/mock/dashboard";
import "./study-hero.css";

interface StudyHeroProps {
  summary: GradesSummaryData | null;
  loading: boolean;
  error: boolean;
}

// The curriculum has no knowledge groups; each column covers three semesters.
const SKILL_GROUPS = ["Đại cương", "Cơ sở", "Chuyên sâu"].map((label, index) => {
  const courses = MOCK_CURRICULUM_RESPONSE.data.filter(
    (course) => course.semester >= index * 3 + 1 && course.semester <= index * 3 + 3,
  );
  const credits = courses.reduce((sum, course) => sum + course.credits, 0);
  const done = courses.filter((course) => course.status === "da-hoc").reduce((sum, course) => sum + course.credits, 0);
  const active = courses.filter((course) => course.status === "dang-hoc").reduce((sum, course) => sum + course.credits, 0);
  return { label, credits, done, active };
});

// The tree is built from the sample curriculum, so its own total is MOCK_STUDENT.curriculumCredits, not the program total.
const SKILL_SAMPLE_LABEL = `Dữ liệu mẫu: cây kỹ năng dựng từ ${MOCK_STUDENT.curriculumCredits} tín chỉ của chương trình mẫu (đã học ${MOCK_STUDENT.earnedCredits}, đang học ${MOCK_STUDENT.inProgressCredits}).`;

function SkillTree() {
  return (
    <div className="study-skill-tree">
      {SKILL_GROUPS.map((group, column) => (
        <div className="study-skill-group" key={group.label}>
          <svg viewBox="0 0 64 85" width="64" height="85" aria-hidden="true" shapeRendering="crispEdges">
            <path className="study-skill-line" d="M32 10v66M12 34h40M12 34v20M52 34v20" />
            {[[26, 3], [6, 44], [46, 44], [26, 69]].map(([x, y], index) => {
              const threshold = ((index + 0.5) / 4) * group.credits;
              const state = group.credits === 0 ? "empty" : threshold < group.done ? "done" : threshold < group.done + group.active ? "active" : "locked";
              return (
                <g className={`study-skill-node study-skill-node--${state}`} key={index} style={{ animationDelay: `${(column * 4 + index) * 40}ms` }}>
                  <rect x={x} y={y} width="12" height="12" />
                  {state === "locked" && <path className="study-skill-lock" d={`M${x + 4} ${y + 5}v-2h4v2m-5 0h6v5h-6z`} />}
                  {state === "empty" && <path className="study-skill-empty" d={`M${x + 4} ${y + 6}h4`} />}
                </g>
              );
            })}
          </svg>
          <span>{group.label}</span>
          <small>HK {column * 3 + 1}–{column * 3 + 3}</small>
          <span className="study-hero-sr-only">
            {group.credits > 0 ? `${group.done}/${group.credits} tín chỉ đã học, ${group.active} tín chỉ đang học` : "Chưa có dữ liệu học phần"}
          </span>
        </div>
      ))}
    </div>
  );
}

function GpaRing({ value, loading }: { value: number | null; loading: boolean }) {
  const filled = value === null ? 0 : Math.round(Math.max(0, Math.min(4, value)) / 4 * 12);
  return (
    <div className="study-gpa-gauge">
      <svg viewBox="0 0 112 112" width="108" height="108" aria-hidden="true" shapeRendering="crispEdges">
        {Array.from({ length: 12 }, (_, index) => (
          <rect
            key={index}
            x="52" y="3" width="8" height="13"
            transform={`rotate(${index * 30} 56 56)`}
            className={`study-gpa-segment${index < filled ? " study-gpa-segment--filled" : ""}`}
          />
        ))}
      </svg>
      <div id="study-gpa-reading" className="study-gpa-reading">
        <strong>{loading ? <span className="study-hero-skeleton" /> : value !== null ? value.toFixed(2) : "—"}</strong>
        <small>/ 4.00</small>
      </div>
      <KeyRound className="study-gpa-key" size={25} strokeWidth={2.3} aria-hidden="true" />
    </div>
  );
}

function StudyFoxy() {
  const spriteRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const sprite = spriteRef.current;
    const hero = sprite?.closest<HTMLElement>(".study-hero");
    if (!sprite || !hero) return;
    const spriteStyle = sprite.style;

    type Clip = "flip" | "lens";
    const sheets = { flip: new window.Image(), lens: new window.Image() };
    const loaded = { flip: false, lens: false };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 1101px)");
    const notes = Array.from(hero.querySelectorAll<HTMLElement>(".study-hero-note"));
    // Per-frame hold (ms) once a frame is shown. Ordinary frames ~240-300; key frames held longer:
    // flip: 4-5 page upright, 8 final smile. lens: 4 notice, 5 peek (hover frame), 6 wink, 7 "aha".
    // Index 0 is the rest pose (unused here: rest timing is set separately).
    const FRAME_MS: Record<Clip, number[]> = {
      flip: [240, 240, 240, 260, 500, 560, 300, 260, 550, 260],
      lens: [240, 240, 240, 300, 450, 600, 450, 600, 350, 260],
    };
    let disposed = false;
    let inView = false;
    let holding = notes.some((note) => note.matches(":hover, :focus-within"));
    let clip: Clip = "flip";
    let frame = 0;
    let phase: "rest" | "play" | "return" = "rest";
    let activeSheet: Clip | null = null;
    let remaining = 3500;
    let deadline = 0;
    let timer: number | undefined;

    function paint(sheet: Clip, index: number) {
      if (activeSheet !== sheet) {
        // Both sheets share frame 1; change sheets at that pose before seeking.
        spriteStyle.backgroundPosition = "0% 0%";
        spriteStyle.backgroundImage = `url("${sheets[sheet].src}")`;
        activeSheet = sheet;
      }
      spriteStyle.backgroundPosition = `${(index % 5) * 25}% ${Math.floor(index / 5) * 100}%`;
    }

    function pause() {
      if (timer === undefined) return;
      window.clearTimeout(timer);
      timer = undefined;
      remaining = Math.max(0, deadline - performance.now());
    }

    function resetCycle() {
      clip = "flip";
      frame = 0;
      phase = "rest";
      remaining = 3500;
    }

    function schedule() {
      if (timer !== undefined || !loaded.flip || !loaded.lens || motion.matches || holding || !inView || document.hidden || !desktop.matches) return;
      deadline = performance.now() + remaining;
      timer = window.setTimeout(advance, remaining);
    }

    function advance() {
      timer = undefined;
      if (phase === "rest") {
        phase = "play";
        frame = 1; // frame 0 is the rest pose, already shown
        remaining = FRAME_MS[clip][1];
      } else if (frame < 9) {
        frame += 1;
        remaining = FRAME_MS[clip][frame];
        if (phase === "return" && frame === 9) resetCycle();
      } else {
        remaining = clip === "flip" ? 3000 : 4000;
        clip = clip === "flip" ? "lens" : "flip";
        frame = 0;
        phase = "rest";
      }
      paint(clip, frame);
      schedule();
    }

    function syncPlayback() {
      if (disposed) return;
      ensureSheets();
      pause();
      if (!loaded.flip) return;
      if (activeSheet === null) paint("flip", 0);
      if (!loaded.lens || motion.matches) {
        resetCycle();
        paint("flip", 0);
        return;
      }
      if (holding) {
        clip = "lens";
        frame = 5;
        phase = "return";
        remaining = FRAME_MS.lens[5]; // thả chuột: nán lại khung soi rồi chạy tiếp đúng nhịp
        paint(clip, frame);
        return;
      }
      schedule();
    }

    function syncInteraction() {
      if (disposed) return;
      const nextHolding = notes.some((note) => note.matches(":hover, :focus-within"));
      if (holding === nextHolding) return;
      holding = nextHolding;
      syncPlayback();
    }

    // focusout precedes the browser moving focus to the next link.
    function onFocusOut() {
      queueMicrotask(syncInteraction);
    }

    function onMotionChange() {
      pause();
      resetCycle();
      syncPlayback();
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(hero);
    document.addEventListener("visibilitychange", syncPlayback);
    motion.addEventListener("change", onMotionChange);
    desktop.addEventListener("change", syncPlayback);
    notes.forEach((note) => {
      note.addEventListener("pointerenter", syncInteraction);
      note.addEventListener("pointerleave", syncInteraction);
      note.addEventListener("focusin", syncInteraction);
      note.addEventListener("focusout", onFocusOut);
    });

    // ~2.2MB of sheets: fetch only once the nook is visible (desktop); lens only when motion is allowed.
    const requested = { flip: false, lens: false };
    function ensureSheets() {
      if (!desktop.matches) return;
      (Object.keys(sheets) as Clip[]).forEach((name) => {
        if (requested[name] || (name === "lens" && motion.matches)) return;
        requested[name] = true;
        const sheet = sheets[name];
        sheet.onload = () => {
          if (disposed) return;
          loaded[name] = sheet.naturalWidth === 2400 && sheet.naturalHeight === 800;
          syncPlayback();
        };
        sheet.onerror = () => {
          if (disposed) return;
          loaded[name] = false;
          syncPlayback();
        };
        sheet.src = `/foxy-study/sheet-study-${name}.webp`;
      });
    }
    ensureSheets();

    return () => {
      disposed = true;
      pause();
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncPlayback);
      motion.removeEventListener("change", onMotionChange);
      desktop.removeEventListener("change", syncPlayback);
      notes.forEach((note) => {
        note.removeEventListener("pointerenter", syncInteraction);
        note.removeEventListener("pointerleave", syncInteraction);
        note.removeEventListener("focusin", syncInteraction);
        note.removeEventListener("focusout", onFocusOut);
      });
      Object.values(sheets).forEach((sheet) => {
        sheet.onload = null;
        sheet.onerror = null;
      });
    };
  }, []);

  return (
    <span className="study-nook" aria-hidden="true">
      <span className="study-foxy">
        <span className="study-foxy-sprite" ref={spriteRef} />
      </span>
    </span>
  );
}

export default function StudyHero({ summary, loading, error }: StudyHeroProps) {
  const hasData = !loading && !error && summary !== null;
  const gpa = hasData && Number.isFinite(Number(summary.GPA)) ? Number(summary.GPA) : null;
  const credits = hasData && Number.isFinite(Number(summary.totalCredits)) ? Number(summary.totalCredits) : null;
  const status = loading ? "Đang tải điểm..." : error ? "Không tải được điểm." : summary === null ? "Chưa có bảng điểm, vào Tính GPA chi tiết để dán bảng điểm." : "";

  return (
    <header className="study-hero" aria-labelledby="study-hero-title">
      <span className="study-hero-corners" aria-hidden="true">
        {["tl", "tr", "bl", "br"].map((corner) => <i key={corner} className={`study-hero-corner study-hero-corner--${corner}`} />)}
      </span>
      <div className="study-hero-copy">
        <div className="study-hero-titlebar">
          <span className="study-hero-logo" aria-hidden="true"><BookOpen size={32} strokeWidth={2.2} /></span>
          <h1 id="study-hero-title">Học <span>tập</span></h1>
        </div>
        <p>Giải mã tri thức, mở khóa tương lai.</p>
      </div>

      <Link href="/dashboard/curriculum" className="study-hero-note study-hero-note--curriculum" aria-labelledby="study-curriculum-title" aria-describedby="study-curriculum-credits">
        <span className="study-paperclip" aria-hidden="true" />
        <span className="study-paper-holes" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <i key={index} />)}</span>
        <h2 id="study-curriculum-title">Chương trình đào tạo</h2>
        <SkillTree />
        <div className="study-note-footer" id="study-curriculum-credits" aria-busy={loading}>
          <span>{loading ? <span className="study-hero-skeleton study-hero-skeleton--credits" /> : <><b>{credits ?? "—"}</b>/{TOTAL_PROGRAM_CREDITS} tín chỉ</>}</span>
          <ChevronRight size={17} aria-hidden="true" />
        </div>
        <span className="study-sample-dot" title={SKILL_SAMPLE_LABEL} role="img" aria-label={SKILL_SAMPLE_LABEL} />
      </Link>

      <Link href="/dashboard/gpa" className="study-hero-note study-hero-note--gpa" aria-labelledby="study-gpa-title" aria-describedby="study-gpa-reading study-gpa-status" aria-busy={loading}>
        <span className="study-pushpin" aria-hidden="true" />
        <h2 id="study-gpa-title">GPA</h2>
        <GpaRing value={gpa} loading={loading} />
        <div className="study-note-footer"><span>Xem bảng điểm</span><ChevronRight size={17} aria-hidden="true" /></div>
        <span id="study-gpa-status" className="study-note-status" role="status" title={status}>{status}</span>
      </Link>
      <StudyFoxy />
    </header>
  );
}
