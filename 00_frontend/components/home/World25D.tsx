"use client";
import "./home.css";
import "./home-responsive.css";
import { Introduction } from "./sections/Introduction";
import Study from "./sections/Study";
import Library from "./sections/Library";
import Battleground from "./sections/Battleground";
import News from "./sections/News";
import Community from "./sections/Community";
import BtnSections from "./sections/BtnSections";
import CosmicCanvas from "./CosmicCanvas";
import HomeIntroOverlay from "./HomeIntroOverlay";
import { isMuted, setMuted, subscribeMuted } from "./sfx";
import {
  GraduationCap,
  Home as HomeIcon,
  Library as LibraryIcon,
  Newspaper,
  Swords,
  Users,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

const allSection = [
  {
    id: 1,
    navLabel: "Trang chủ",
    Icon: HomeIcon,
    Component: Introduction,
    title: "Học hết mình. Chơi cùng nhau.",
    description:
      "Không gian số dành cho sinh viên KMA học tập, chia sẻ tài liệu, thi đấu và kết nối trong cùng một vũ trụ.",
    sky: ["#090D18", "#0F1526", "#E9C46A", "#C1272D"],
  },
  {
    id: 2,
    navLabel: "Học tập",
    Icon: GraduationCap,
    Component: Study,
    title: "Học tập",
    description:
      "Ba công cụ nối với nhau: tính điểm, xem chương trình của ngành, và biết mình đã đi được bao xa.",
    sky: ["#0D162C", "#090E1B", "#E9C46A", "#C1272D"],
  },
  {
    id: 3,
    navLabel: "Thư viện",
    Icon: LibraryIcon,
    Component: Library,
    title: "Kiến thức của KMA, cùng nhau chia sẻ.",
    description: "",
    sky: ["#08171B", "#0A111D", "#3DAA7D", "#E9C46A"],
  },
  {
    id: 4,
    navLabel: "Battleground",
    Icon: Swords,
    Component: Battleground,
    title: "Sau giờ học, vào trận cùng nhau.",
    description:
      "Sinh tồn theo lượt: di chuyển trên bản đồ, tìm vật phẩm và đối đầu cùng các bạn trong cộng đồng KMA.",
    sky: ["#1B0911", "#280C14", "#C1272D", "#E9C46A"],
  },
  {
    id: 5,
    navLabel: "Tin tức",
    Icon: Newspaper,
    Component: News,
    title: "Tin tức KMA",
    description:
      "Thông báo, tin học vụ và thời hạn từ nguồn của Học viện, gom về một chỗ. Mỗi tin ghi rõ nguồn và dẫn về bài gốc.",
    sky: ["#0B1325", "#0B101E", "#8FA6C4", "#3DAA7D"],
  },
  {
    id: 6,
    navLabel: "Cộng đồng",
    Icon: Users,
    Component: Community,
    title: "Một cộng đồng KMA, nhiều hành trình chung.",
    description:
      "Cùng học tập, chia sẻ kiến thức và tạo nên những trải nghiệm đáng nhớ.",
    sky: ["#170F22", "#261016", "#E9C46A", "#C1272D"],
  },
];

const hexToRgb = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

const parsedSkies = allSection.map((s) => s.sky.map(hexToRgb));

const DEPTH = 2000;
const TONG = (allSection.length - 1) * DEPTH;

// Quãng cuộn ổn định: bề cao track = N*100vh (vh = khung lớn nhất trên điện thoại) nên không đổi khi thanh
// trình duyệt co/giãn. Dùng window.innerHeight thì mỗi lần thanh đổi, tiến độ nhảy một nhịp (giật khi lướt tới section).
function scrollRange(track: HTMLElement | null) {
  const n = allSection.length;
  if (track && n > 1) return (track.offsetHeight * (n - 1)) / n;
  return document.documentElement.scrollHeight - window.innerHeight;
}
const VUNG_TRUOC = 1500;
const VUNG_SAU = 600;
const INTRO_STORAGE_KEY = "kma-home-intro-seen";
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function World25D() {
  const targetProcess = useRef(0);
  const currentProcess = useRef(0);
  const scrollVelocity = useRef(0);
  const layerRef = useRef<(HTMLDivElement | null)[]>([]);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stickyRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const railRef = useRef<HTMLSpanElement | null>(null);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const introOpenRef = useRef(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [introRevealing, setIntroRevealing] = useState(false);
  const [introRunId, setIntroRunId] = useState(0);
  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => false);

  useEffect(() => {
    introOpenRef.current = introOpen;
  }, [introOpen]);

  // Tự động phát Intro 1 lần/phiên (sessionStorage), tắt nếu prefers-reduced-motion
  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;

    try {
      const seen = window.sessionStorage.getItem(INTRO_STORAGE_KEY);
      if (seen !== "1") {
        window.requestAnimationFrame(() => {
          setIntroRunId((n) => n + 1);
          setIntroOpen(true);
        });
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn sessionStorage
    }
  }, []);

  const handleDoorOpen = useCallback(() => {
    setIntroRevealing(true);
  }, []);

  const handleFinishIntro = useCallback(() => {
    setIntroOpen(false);
    setIntroRevealing(false);
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Bỏ qua lỗi lưu trữ
    }
  }, []);

  useEffect(() => {
    let frameId = 0;
    const tiltMedia = window.matchMedia(
      "(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let mx = 0;
    let my = 0;
    let tmx = 0;
    let tmy = 0;

    function onPointerMove(e: PointerEvent) {
      if (!tiltMedia.matches || e.pointerType !== "mouse") return;
      tmx = e.clientX / (window.innerWidth || 1) - 0.5;
      tmy = e.clientY / (window.innerHeight || 1) - 0.5;
    }

    function onPointerLeave() {
      tmx = 0;
      tmy = 0;
    }

    function resetWorldTilt() {
      if (tiltMedia.matches) return;
      mx = my = tmx = tmy = 0;
      stickyRef.current?.style.setProperty("--mx", "0");
      stickyRef.current?.style.setProperty("--my", "0");
    }

    function xulicuon() {
      const maxScroll = scrollRange(trackRef.current);
      let progress = 0;
      if (maxScroll > 0)
        progress = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
      targetProcess.current = progress;
      const nextScrolled = window.scrollY > 30;
      setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    }

    function veMotKhung() {
      const prevProgress = currentProcess.current;
      currentProcess.current +=
        (targetProcess.current - currentProcess.current) * 0.085;
      // Tốc độ thay đổi dùng cho hiệu ứng tia warp của CosmicCanvas
      scrollVelocity.current = currentProcess.current - prevProgress;

      frameId = requestAnimationFrame(veMotKhung);

      if (tiltMedia.matches) {
        const prevMx = mx;
        const prevMy = my;
        mx += (tmx - mx) * 0.06;
        my += (tmy - my) * 0.06;
        if (
          stickyRef.current &&
          (Math.abs(mx - prevMx) > 0.0002 || Math.abs(my - prevMy) > 0.0002)
        ) {
          stickyRef.current.style.setProperty("--mx", mx.toFixed(4));
          stickyRef.current.style.setProperty("--my", my.toFixed(4));
        }
      }

      const worldTilt =
        tiltMedia.matches
          ? `translate3d(${(mx * -22).toFixed(1)}px, ${(my * -14).toFixed(1)}px, 0) rotateX(${(-my * 4.5).toFixed(2)}deg) rotateY(${(mx * 6).toFixed(2)}deg) `
          : "";

      if (allSection.length > 0) {
        allSection.forEach((_, i) => {
          const el = layerRef.current[i];
          if (!el) return;
          const z = -i * DEPTH + currentProcess.current * TONG;
          el.style.transform = `${worldTilt}translate3d(0,0, ${z.toFixed(1)}px)`;
          const opacity =
            z > 0
              ? Math.max(0, 1 - z / VUNG_SAU)
              : Math.max(0, 1 - Math.abs(z) / VUNG_TRUOC);
          el.style.opacity = String(opacity);
          el.style.pointerEvents = opacity > 0.5 ? "auto" : "none";
        });
      }

      if (trackRef.current) {
        const cam = currentProcess.current * (allSection.length - 1);
        const ia = Math.min(allSection.length - 1, Math.floor(cam));
        const ib = Math.min(allSection.length - 1, ia + 1);
        const k = cam - ia;
        const sky = [0, 1, 2, 3].map((n) =>
          parsedSkies[ia][n].map((v, c) =>
            Math.round(v + (parsedSkies[ib][n][c] - v) * k),
          ),
        );
        trackRef.current.style.setProperty("--sky-a", `rgb(${sky[0]})`);
        trackRef.current.style.setProperty("--sky-b", `rgb(${sky[1]})`);
        trackRef.current.style.setProperty("--glow-1", `rgb(${sky[2]})`);
        trackRef.current.style.setProperty("--glow-2", `rgb(${sky[3]})`);
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${currentProcess.current.toFixed(4)})`;
      }

      const nextActive = Math.round(
        currentProcess.current * (allSection.length - 1),
      );
      setActiveIndex((prev) => (prev === nextActive ? prev : nextActive));
    }

    window.addEventListener("scroll", xulicuon, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave, { passive: true });
    tiltMedia.addEventListener("change", resetWorldTilt);
    xulicuon();
    frameId = requestAnimationFrame(veMotKhung);
    return () => {
      window.removeEventListener("scroll", xulicuon);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      tiltMedia.removeEventListener("change", resetWorldTilt);
      cancelAnimationFrame(frameId);
    };
  }, []);

  const goToSection = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(allSection.length - 1, index));
    const maxScroll = scrollRange(trackRef.current);
    const progress = (clamped * DEPTH) / TONG;
    window.scrollTo({ top: progress * maxScroll, behavior: "smooth" });
  }, []);

  // Đồng bộ vệt gạch vàng kim trượt dưới mục nav đang active (Editorial Rail)
  const syncNavRail = useCallback((index: number) => {
    const navEl = navRef.current;
    const railEl = railRef.current;
    const activeEl = dotRefs.current[index];
    if (!navEl || !railEl || !activeEl || activeEl.offsetWidth === 0) {
      railEl?.classList.remove("is-ready");
      return;
    }
    const inset = 12;
    const width = Math.max(18, activeEl.offsetWidth - inset * 2);
    const left = activeEl.offsetLeft + inset;
    navEl.style.setProperty("--rail-x", `${left}px`);
    navEl.style.setProperty("--rail-w", `${width}px`);
    railEl.classList.add("is-ready");
  }, []);

  useIsomorphicLayoutEffect(() => {
    const navEl = navRef.current;
    const syncOverflow = () => {
      if (navEl) navEl.dataset.moreRight = String(navEl.scrollLeft + navEl.clientWidth < navEl.scrollWidth - 2);
    };
    const onResize = () => {
      syncNavRail(activeIndex);
      const activeEl = dotRefs.current[activeIndex];
      if (!navEl || !activeEl || !window.matchMedia("(max-width: 767px)").matches) return;
      // Leave the active label clear of the right-edge overflow hint; never scroll the page.
      const left = activeEl.offsetLeft - 8;
      const right = activeEl.offsetLeft + activeEl.offsetWidth + 28;
      if (left < navEl.scrollLeft) navEl.scrollLeft = Math.max(0, left);
      else if (right > navEl.scrollLeft + navEl.clientWidth) navEl.scrollLeft = right - navEl.clientWidth;
      syncOverflow();
    };
    onResize();
    navEl?.addEventListener("scroll", syncOverflow, { passive: true });
    let observer: ResizeObserver | null = null;
    if (navEl && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(onResize);
      observer.observe(navEl);
    }
    window.addEventListener("resize", onResize, { passive: true });
    document.fonts?.ready.then(onResize);
    return () => {
      observer?.disconnect();
      navEl?.removeEventListener("scroll", syncOverflow);
      window.removeEventListener("resize", onResize);
    };
  }, [activeIndex, syncNavRail]);

  // Hỗ trợ phím mũi tên ↑ / ↓ để nhảy mượt giữa các section
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (introOpenRef.current) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const currentTargetIdx = Math.round(
          targetProcess.current * (allSection.length - 1),
        );
        const delta = e.key === "ArrowDown" ? 1 : -1;
        goToSection(currentTargetIdx + delta);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goToSection]);

  return (
    <>
      <HomeIntroOverlay
        key={introRunId}
        open={introOpen}
        onDoorOpen={handleDoorOpen}
        onFinish={handleFinishIntro}
      />

      <div
        ref={trackRef}
        className={`home-track${introOpen ? (introRevealing ? " is-intro-revealing" : " is-intro-locked") : ""}`}
        style={{ height: `${allSection.length * 100}vh` }}
      >
        <div ref={stickyRef} className="home-sticky">
          <div className="home-world" aria-hidden="true">
            <div className="home-world-sky" />
            <div className="home-world-orb home-world-orb--a" />
            <div className="home-world-orb home-world-orb--b" />
            <div className="home-world-orb home-world-orb--c" />
            <CosmicCanvas
              progressRef={currentProcess}
              velocityRef={scrollVelocity}
            />
          </div>

          <header className={`home-bar${isScrolled ? " is-scrolled" : ""}`}>
            <button
              type="button"
              className="home-brand"
              aria-label="KMA Overall, về đầu trang chủ"
              onClick={() => goToSection(0)}
            >
              <svg
                className="home-brand-mark"
                viewBox="0 0 32 32"
                aria-hidden="true"
              >
                <path d="M3 10 16 5l13 5" />
                <path d="M6 10v17M26 10v17M10 27v-7a6 6 0 0 1 12 0v7" />
              </svg>
              <span className="home-brand-name">
                KMA <b>Overall</b>
              </span>
            </button>

            <nav
              ref={navRef}
              className="home-dots"
              aria-label="Các phần của trang chủ"
            >
              {allSection.map((section, i) => (
                <button
                  key={section.id}
                  ref={(el) => {
                    dotRefs.current[i] = el;
                  }}
                  type="button"
                  className={
                    i === activeIndex ? "home-dot home-dot-active" : "home-dot"
                  }
                  aria-current={i === activeIndex ? "true" : undefined}
                  aria-label={section.navLabel}
                  title={section.navLabel}
                  onClick={() => goToSection(i)}
                >
                  <section.Icon className="hidden home-dot-icon" size={22} aria-hidden="true" focusable="false" />
                  <span className="home-dot-label">{section.navLabel}</span>
                </button>
              ))}
              <span
                ref={railRef}
                className="home-dots-rail"
                aria-hidden="true"
              />
            </nav>

            <div className="home-bar-end">
              <button
                type="button"
                className="home-sound"
                aria-pressed={!muted}
                aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
                onClick={() => {
                  setMuted(!muted);
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 9v6h4l5 4V5L8 9z" />
                  {muted ? (
                    <path d="m17 9 5 6m0-6-5 6" />
                  ) : (
                    <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
                  )}
                </svg>
              </button>

              <BtnSections name="Đăng nhập" variant="login" href="/login" />
            </div>

            <div className="home-bar-progress" aria-hidden="true">
              <div ref={progressBarRef} className="home-bar-progress-fill" />
            </div>
          </header>

          {!introOpen && (
            <div className="hidden home-mobile-wayfinding">
              {!isScrolled && (
                <button type="button" className="home-mobile-scroll-cue" onClick={() => goToSection(1)} aria-label="Cuộn xuống phần Học tập">
                  Cuộn xuống
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M12 4v16m-6-6 6 6 6-6" />
                  </svg>
                </button>
              )}
              <p className="home-mobile-section-count" role="status" aria-live="polite" aria-atomic="true">
                <span className="home-mobile-sr-only">Đang xem {allSection[activeIndex].navLabel}, phần </span>
                {activeIndex + 1}<span aria-hidden="true"> / </span><span className="home-mobile-sr-only"> trên </span>{allSection.length}
              </p>
            </div>
          )}

          {allSection.map((section, i) => (
            <div
              key={section.id}
              className="home-layer"
              ref={(el) => {
                layerRef.current[i] = el;
              }}
            >
              <section.Component
                title={section.title}
                description={section.description}
                goToSection={goToSection}
                isActive={i === activeIndex}
              />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
