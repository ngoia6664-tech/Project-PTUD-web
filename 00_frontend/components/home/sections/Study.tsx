"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Calculator, Route } from "lucide-react";
import BtnSections from "./BtnSections";
import TiltCard from "./TiltCard";
import type { SectionProps } from "./type";

const TARGET_GPA = 3.42;
const TARGET_PROGRESS = 75;
const STUDY_TABS = [
  { id: "gpa", label: "GPA", Icon: Calculator },
  { id: "route", label: "Lộ trình", Icon: Route },
] as const;
const MAJORS = [
  { id: "cntt", short: "CNTT", full: "Công nghệ thông tin", title: "Chương trình CNTT" },
  { id: "attt", short: "ATTT", full: "An toàn thông tin", title: "Chương trình ATTT" },
  { id: "dtvt", short: "ĐTVT", full: "Điện tử viễn thông", title: "Chương trình ĐTVT" },
] as const;
// Lộ trình minh họa: 8 học kỳ, đã qua 3, đang ở học kỳ 4 (không phải dữ liệu thật).
const ROUTE_NODES = [
  ...[35, 118, 202, 285].map((x, i) => ({ n: i + 1, x, y: 30 })),
  ...[285, 202, 118, 35].map((x, i) => ({ n: i + 5, x, y: 90 })),
];
const ROUTE_CURRENT = 4;

function subscribeToMobile(onChange: () => void) {
  const media = window.matchMedia("(max-width: 767px)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
const getMobile = () => window.matchMedia("(max-width: 767px)").matches;

export default function Study({
  title,
  description,
  isActive,
}: SectionProps) {
  const [gpa, setGpa] = useState(0);
  const [progress, setProgress] = useState(0);
  const [activeTab, setActiveTab] = useState(0);
  const [major, setMajor] = useState(0);
  const isMobile = useSyncExternalStore(subscribeToMobile, getMobile, () => false);
  const tabListRef = useRef<HTMLDivElement>(null);
  const majorListRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (!isActive || hasAnimated.current) return;

    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
    const dur = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1500;
    const t0 = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const p = dur === 0 ? 1 : Math.min(1, Math.max(0, (now - t0) / dur));
      const e = easeOut(p);
      setGpa(TARGET_GPA * e);
      setProgress(Math.round(TARGET_PROGRESS * e));
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        // Chỉ đánh dấu khi đếm xong: lướt ngang qua section sẽ hủy giữa chừng, lần sau phải đếm lại
        hasAnimated.current = true;
      }
    };

    const timer = window.setTimeout(() => {
      rafId = requestAnimationFrame(step);
    }, 250);

    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(rafId);
    };
  }, [isActive]);

  return (
    <section className="home-study" aria-labelledby="homeStudyTitle">
      <div className="home-stage">
        <header className="home-header-study home-head">
          <h2 id="homeStudyTitle">{title}</h2>
          <p>
            <span className="home-desktop-description">{description}</span>
            <span className="hidden home-mobile-description">Tính điểm và xem lộ trình học.</span>
          </p>
        </header>

        <div ref={tabListRef} className="home-study-tabs" role="tablist" aria-label="Công cụ học tập" hidden={!isMobile}
          onKeyDown={(event) => {
            let next = activeTab;
            switch (event.key) {
              case "ArrowRight": next = (activeTab + 1) % STUDY_TABS.length; break;
              case "ArrowLeft": next = (activeTab - 1 + STUDY_TABS.length) % STUDY_TABS.length; break;
              case "Home": next = 0; break;
              case "End": next = STUDY_TABS.length - 1; break;
              default: return;
            }
            event.preventDefault();
            event.stopPropagation();
            setActiveTab(next);
            tabListRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus({ preventScroll: true });
          }}>
          {STUDY_TABS.map(({ id, label, Icon }, index) => (
            <button key={id} type="button" role="tab" id={`home-study-tab-${id}`}
              aria-controls={`home-study-panel-${id}`} aria-selected={activeTab === index}
              tabIndex={activeTab === index ? 0 : -1} onClick={() => setActiveTab(index)}>
              <Icon size={17} aria-hidden="true" />{label}
            </button>
          ))}
        </div>

        <div className="home-main-study">
          <TiltCard className={`study-featureGPA${activeTab === 0 ? " home-study-active" : ""}`}>
            <div className="home-glass home-glass--near home-spot" id="home-study-panel-gpa"
              role={isMobile ? "tabpanel" : undefined} aria-labelledby={isMobile ? "home-study-tab-gpa" : undefined}
              tabIndex={isMobile ? 0 : undefined} hidden={isMobile && activeTab !== 0}>
              <h3>GPA Calculator</h3>
              <p>
                <span hidden={isMobile}>Tính GPA theo thang 4 và thử xem cần đạt bao nhiêu ở các kỳ sau
                để chạm mục tiêu.</span>
                <span hidden={!isMobile}>Thử điểm và đặt mục tiêu GPA.</span>
              </p>
              <div className="home-gpa" data-float="1.2">
                <output className="home-gpa-num" aria-describedby="homeGpaNote">
                  {(isMobile ? TARGET_GPA : gpa).toFixed(2)}
                </output>
                <span className="home-gpa-scale">/ 4.00</span>
              </div>
              <div className="home-meter" aria-hidden="true">
                <span style={{ width: `${((isMobile ? TARGET_GPA : gpa) / 4) * 100}%` }} />
              </div>
              <p className="home-note" id="homeGpaNote">
                GPA minh họa, không phải điểm của bạn.
              </p>
              <BtnSections
                name="Tính GPA"
                variant="primary"
                effect="book"
                href="/dashboard/gpa"
              />
            </div>
          </TiltCard>

          <TiltCard className="study-program">
            <div className="home-glass home-spot" id="home-study-panel-program">
              <h3>Chương trình đào tạo</h3>
              <p>
                <span hidden={isMobile}>Xem chương trình theo ngành và khóa: học phần, tín chỉ, môn bắt
                buộc và tự chọn.</span>
                <span hidden={!isMobile}>Học phần và tín chỉ theo ngành.</span>
              </p>
              <ul className="home-majors" aria-label="Chọn ngành">
                <li>
                  <button type="button" className="home-spot" data-float="0.8" aria-label="Công nghệ thông tin">
                    <b>CNTT</b>
                    <span>Công nghệ thông tin</span>
                  </button>
                </li>
                <li>
                  <button type="button" className="home-spot" data-float="1.1" aria-label="An toàn thông tin">
                    <b>ATTT</b>
                    <span>An toàn thông tin</span>
                  </button>
                </li>
                <li>
                  <button type="button" className="home-spot" data-float="1.4" aria-label="Điện tử viễn thông">
                    <b>ĐTVT</b>
                    <span>Điện tử – viễn thông</span>
                  </button>
                </li>
              </ul>
              <p className="home-note">
                <span hidden={isMobile}>Dữ liệu từng ngành đang được đối chiếu, trang ngành sẽ mở khi
                xác minh xong.</span>
                <span hidden={!isMobile}>Trang ngành sẽ mở sau khi xác minh dữ liệu.</span>
              </p>
            </div>
          </TiltCard>

          <TiltCard className="study-audit">
            <div className="home-glass home-glass--far home-spot" id="home-study-panel-progress">
              <svg
                className="home-ring"
                viewBox="0 0 100 100"
                data-float="1"
                aria-hidden="true"
              >
                <circle cx="50" cy="50" r="42" />
                <circle
                  className="home-ring-val"
                  cx="50"
                  cy="50"
                  r="42"
                  pathLength={100}
                  style={{ strokeDasharray: `${progress} 100` }}
                />
              </svg>
              <span className="home-ring-label" aria-hidden="true">
                {isMobile ? TARGET_PROGRESS : progress}%
              </span>
              <h3>Tiến độ học tập</h3>
              <p>
                <span hidden={isMobile}>Biết mình đã đi đến đâu. Theo dõi những học phần đã hoàn thành và
                những gì còn lại trong chương trình học.</span>
                <span hidden={!isMobile}>Theo dõi học phần đã hoàn thành.</span>
              </p>
              <p className="home-note">Vòng 75% là minh họa.</p>
              <BtnSections
                name="Xem tiến độ"
                variant="quiet"
                effect="book"
                href="/dashboard/curriculum"
              />
            </div>
          </TiltCard>

          <div className="home-study-route" id="home-study-panel-route" role="tabpanel"
            aria-labelledby="home-study-tab-route" tabIndex={0} hidden={!isMobile || activeTab !== 1}>
            <div className="home-study-route-top">
              <h3>{MAJORS[major].title}</h3>
              <span className="home-chip home-example-chip">Ví dụ</span>
            </div>
            <div ref={majorListRef} className="home-route-majors" role="radiogroup" aria-label="Chọn ngành"
              onKeyDown={(event) => {
                const d = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1
                  : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
                if (!d) return;
                event.preventDefault();
                event.stopPropagation();
                const next = (major + d + MAJORS.length) % MAJORS.length;
                setMajor(next);
                majorListRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus({ preventScroll: true });
              }}>
              {MAJORS.map((m, index) => (
                <button key={m.id} type="button" role="radio" aria-checked={major === index}
                  aria-label={m.full} tabIndex={major === index ? 0 : -1} onClick={() => setMajor(index)}>
                  {m.short}
                </button>
              ))}
            </div>
            <svg className="home-route-svg" viewBox="0 0 320 120" role="img"
              aria-label={`Ví dụ lộ trình 8 học kỳ: đã qua ${ROUTE_CURRENT - 1} học kỳ, đang ở học kỳ ${ROUTE_CURRENT}`}>
              <path className="home-route-line" d="M35 30H285C315 30 315 90 285 90H35" />
              <path className="home-route-line home-route-line--done" d="M35 30H202" />
              {ROUTE_NODES.map(({ n, x, y }) => (
                <g key={n} className={n < ROUTE_CURRENT ? "is-done" : n === ROUTE_CURRENT ? "is-now" : "is-next"}>
                  <circle cx={x} cy={y} r="17" />
                  <text x={x} y={y + 4.5} textAnchor="middle">{n}</text>
                </g>
              ))}
            </svg>
            <p className="home-route-login">Đăng nhập để xem chương trình của bạn.</p>
            <BtnSections name="Đăng nhập" variant="quiet" href="/login" />
          </div>
        </div>
      </div>
    </section>
  );
}
