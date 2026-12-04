"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import { Check, Search, ShieldCheck, Upload } from "lucide-react";
import BtnSections from "./BtnSections";
import type { SectionProps } from "./type";

const LIBRARY_TABS = [
  { id: "search", label: "Tìm tài liệu", Icon: Search, description: "Tìm tài liệu theo ngành hoặc theo học phần." },
  { id: "upload", label: "Đóng góp", Icon: Upload, description: "Đóng góp tài liệu của bạn cho cộng đồng." },
  { id: "review", label: "Kiểm duyệt", Icon: ShieldCheck, description: "Tài liệu được kiểm duyệt trước khi công khai." },
] as const;

const LIB_RESULTS = [
  { type: "PDF", name: "Giải tích 1 – Tổng hợp", meta: "Học phần · 15 MB", hot: true },
  { type: "DOCX", name: "Đề cương ôn tập", meta: "Học phần · 2 MB", hot: false },
  { type: "PPT", name: "Slide bài giảng", meta: "Học phần · 8 MB", hot: false },
];

function subscribeToMobile(onChange: () => void) {
  const media = window.matchMedia("(max-width: 767px)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
const getMobile = () => window.matchMedia("(max-width: 767px)").matches;

export default function Library({ title }: SectionProps) {
  const pageRef = useRef<HTMLDivElement | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const tabListRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState(0);
  const isMobile = useSyncExternalStore(subscribeToMobile, getMobile, () => false);

  return (
    <section className="home-library" aria-labelledby="homeLibTitle">
      <div className="home-stage home-library-inner">
        <div className="home-library-text">
          <h2 id="homeLibTitle">{title}</h2>
          <div className="home-library-mobile" hidden={!isMobile}>
            <p className="home-library-lead">Tài liệu học phần, cùng nhau chia sẻ.</p>
            <div ref={tabListRef} className="home-study-tabs home-library-tabs" role="tablist" aria-label="Khám phá thư viện"
              onKeyDown={(event) => {
                let next = activeTab;
                switch (event.key) {
                  case "ArrowRight": next = (activeTab + 1) % LIBRARY_TABS.length; break;
                  case "ArrowLeft": next = (activeTab - 1 + LIBRARY_TABS.length) % LIBRARY_TABS.length; break;
                  case "Home": next = 0; break;
                  case "End": next = LIBRARY_TABS.length - 1; break;
                  default: return;
                }
                event.preventDefault();
                event.stopPropagation();
                setActiveTab(next);
                tabListRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus({ preventScroll: true });
              }}>
              {LIBRARY_TABS.map(({ id, label, Icon }, index) => (
                <button key={id} type="button" role="tab" id={`home-library-tab-${id}`}
                  aria-controls={`home-library-panel-${id}`} aria-selected={activeTab === index}
                  tabIndex={activeTab === index ? 0 : -1} onClick={() => setActiveTab(index)}>
                  <Icon size={16} aria-hidden="true" />{label}
                </button>
              ))}
            </div>
            {LIBRARY_TABS.map(({ id, label, description }, index) => (
              <div key={id} className="home-library-panel" id={`home-library-panel-${id}`}
                role="tabpanel" aria-labelledby={`home-library-tab-${id}`} tabIndex={0}
                hidden={activeTab !== index}>
                <div className="home-library-panel-top">
                  <h3>{label}</h3>
                  <span className="home-chip home-example-chip">Ví dụ</span>
                </div>
                <p>{description}</p>
                {id === "search" && (
                  <div className="home-library-example home-lib-search" role="img" aria-label="Ví dụ tìm tài liệu: tìm Giải tích 1, lọc theo học phần, ba kết quả PDF, DOCX và PPT">
                    <div className="home-library-search" aria-hidden="true">
                      <Search size={16} /><span>Giải tích 1</span><i className="home-lib-caret" />
                    </div>
                    <div className="home-library-filters" aria-hidden="true">
                      <span>Ngành</span><span className="is-on">Học phần</span><span>Loại tệp</span>
                    </div>
                    <ul className="home-lib-results" aria-hidden="true">
                      {LIB_RESULTS.map(({ type, name, meta, hot }) => (
                        <li key={type}>
                          <b className={`home-lib-type home-lib-type--${type.toLowerCase()}`}>{type}</b>
                          <span><strong>{name}</strong><small>{meta}</small></span>
                          {hot && <em>Nổi bật</em>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {id === "upload" && (
                  <div className="home-library-example home-library-upload" role="img" aria-label="Ví dụ đóng góp: tệp Giải_tich_1.pdf tải lên đến 100% và được nhận. Hỗ trợ PDF, DOCX, PPTX, tối đa 50 MB">
                    <span className="home-lib-drop" aria-hidden="true"><Upload size={22} /></span>
                    <div className="home-lib-file" aria-hidden="true">
                      <b className="home-lib-type home-lib-type--pdf">PDF</b>
                      <span><strong>Giải_tich_1.pdf</strong><i className="home-lib-bar"><u /></i></span>
                      <em><Check size={14} />Đã nhận</em>
                    </div>
                    <span className="home-lib-hint" aria-hidden="true">PDF, DOCX, PPTX · tối đa 50 MB</span>
                  </div>
                )}
                {id === "review" && (
                  <div className="home-library-example home-lib-review-box">
                    <ol className="home-library-review" aria-label="Ví dụ quy trình kiểm duyệt: Gửi xong, Duyệt đang xử lý, Công khai chưa tới">
                      {[["Gửi", "done"], ["Đang duyệt", "now"], ["Công khai", "next"]].map(([step, state], stepIndex) => (
                        <li key={step} className={`is-${state}`} aria-current={state === "now" ? "step" : undefined}>
                          <span className="home-lib-dot" aria-hidden="true">{state === "done" ? <Check size={16} /> : stepIndex + 1}</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                    <p className="home-lib-shield"><ShieldCheck size={16} aria-hidden="true" />Đã kiểm duyệt trước khi công khai</p>
                  </div>
                )}
              </div>
            ))}
          </div>
          <ul className="home-points">
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <span>Tìm tài liệu theo ngành hoặc theo học phần.</span>
            </li>
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
              </svg>
              <span>Đóng góp tài liệu của bạn cho cộng đồng.</span>
            </li>
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>Tài liệu được kiểm duyệt trước khi công khai.</span>
            </li>
          </ul>
          <BtnSections
            name="Khám phá thư viện"
            variant="primary"
            effect="shelf"
            href="/dashboard/library"
          />
        </div>

        <div className="home-pages">
          <div className="home-page home-page--3" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="home-page home-page--2" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div
            ref={pageRef}
            className="home-page home-page--1 home-spot"
            onPointerEnter={() => {
              if (pageRef.current) {
                rectRef.current = pageRef.current.getBoundingClientRect();
              }
            }}
            onPointerMove={(e) => {
              const el = pageRef.current;
              if (!el) return;
              const r = rectRef.current || el.getBoundingClientRect();
              el.style.setProperty("--sx", `${(e.clientX - r.left).toFixed(1)}px`);
              el.style.setProperty("--sy", `${(e.clientY - r.top).toFixed(1)}px`);
            }}
            onPointerLeave={() => {
              rectRef.current = null;
            }}
          >
            <span className="home-chip">Nội dung minh họa</span>
            <strong>Tài liệu học phần</strong>
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
      </div>
    </section>
  );
}
