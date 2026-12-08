import Link from "next/link";

const SAMPLE_TERMS = [
  { num: 1, credits: 19, state: "done" },
  { num: 2, credits: 21, state: "done" },
  { num: 3, credits: 22, state: "now" },
  { num: 4, credits: 18, state: "todo" },
  { num: 5, credits: 17, state: "todo" },
  { num: 6, credits: 16, state: "todo" },
  { num: 7, credits: 14, state: "todo" },
  { num: 8, credits: 10, state: "todo" },
  { num: 9, credits: 8, state: "todo" },
] as const;

export default function HomeGpaDemo() {
  return (
    <section className="home-sec" id="hoctap">
      <span id="gpa" className="home-anchor" aria-hidden="true" />
      <h2 className="home-rv">Học tập: <mark>điểm số</mark>, mục tiêu, chặng đường</h2>
      <p className="home-lead home-rv">
        Tính GPA thang 4 trực tiếp không cần đăng nhập, xem thử chặng đường tín chỉ qua từng học kỳ và canh mốc học bổng cùng Foxy.
      </p>

      <div className="home-study-tabs home-rv" role="tablist" aria-label="Các công cụ học tập">
        <button
          id="tab-gpa"
          type="button"
          role="tab"
          aria-selected="true"
          aria-controls="panel-gpa"
          data-study-tab="gpa"
        >
          Tính GPA
        </button>
        <button
          id="tab-roadmap"
          type="button"
          role="tab"
          aria-selected="false"
          aria-controls="panel-roadmap"
          data-study-tab="roadmap"
          tabIndex={-1}
        >
          Chặng đường
        </button>
        <button
          id="tab-goal"
          type="button"
          role="tab"
          aria-selected="false"
          aria-controls="panel-goal"
          data-study-tab="goal"
          tabIndex={-1}
        >
          Mục tiêu học bổng
        </button>
      </div>

      <div className="home-study-panels" id="studyPanels">
        {/* TAB 1: TÍNH GPA (giữ nguyên logic demo hiện có) */}
        <div
          id="panel-gpa"
          className="home-study-panel home-active"
          role="tabpanel"
          aria-labelledby="tab-gpa"
        >
          <div className="home-demo">
            <div className="home-card home-rv">
              <h3>Bảng điểm học kỳ</h3>
              <div className="home-gpa-tools">
                <button className="home-btn home-ink home-sm" id="pasteSample" type="button">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                    <rect x="8" y="4" width="12" height="16" />
                    <path d="M4 8v12h12" />
                  </svg>
                  Dán thử bảng điểm KMA
                </button>
                <button className="home-btn home-sm" id="add" type="button">+ Thêm môn</button>
              </div>
              <div className="home-scan-wrap">
                <div className="home-scan-beam" id="scanBeam"></div>
                <div id="rows"></div>
              </div>
              <div className="home-target-box">
                <div className="home-target-head">
                  <label htmlFor="targetRange">Mục tiêu GPA học kỳ này</label>
                  <b id="targetVal" className="home-num">3.60 · Xuất sắc</b>
                </div>
                <input id="targetRange" type="range" min="2.0" max="4.0" step="0.1" defaultValue="3.6" />
              </div>
            </div>
            <div className="home-card home-out home-rv" id="gpaOut">
              <div className="home-stamp" id="stamp">TÍNH XONG!</div>
              <div>
                <div className="home-gpa-foxy-stage">
                  <div className="home-gpa-sprite" id="gpaFoxy" role="img" aria-label="Foxy phản ứng theo điểm GPA"></div>
                </div>
                <div className="home-gpa-bubble" id="gpaBubble">Đang cầm kính lúp soi bảng điểm…</div>
              </div>
              <div>
                <div className="home-big home-num" id="gv">0.00<small> / 4</small></div>
                <div className="home-bar"><i id="gb" style={{ width: "0%" }}></i></div>
                <em id="gt">Nhập điểm để bắt đầu</em>
                <Link className="home-btn" style={{ marginTop: "12px" }} href="/login">Lưu bảng điểm &amp; đặt mục tiêu</Link>
              </div>
            </div>
          </div>
        </div>

        {/* TAB 2: CHẶNG ĐƯỜNG (dữ liệu ví dụ tĩnh) */}
        <div
          id="panel-roadmap"
          className="home-study-panel"
          role="tabpanel"
          aria-labelledby="tab-roadmap"
          hidden
        >
          <div className="home-card home-roadmap-card">
            <div className="home-roadmap-head">
              <div>
                <h3>Tiến độ tín chỉ theo học kỳ</h3>
                <p className="home-roadmap-sub">Kỳ 3/9 · 62/145 tín chỉ tích lũy &amp; đang học</p>
              </div>
              <span className="home-chip home-c1">Dữ liệu ví dụ</span>
            </div>

            <div className="home-roadmap-track-wrap">
              <div className="home-roadmap-fox" aria-hidden="true"></div>
              <div className="home-bar home-roadmap-bar" aria-label="62 trên 145 tín chỉ">
                <i style={{ width: "42.8%" }}></i>
              </div>
            </div>

            <div className="home-roadmap-grid" role="list" aria-label="Các mốc học kỳ">
              {SAMPLE_TERMS.map((t) => (
                <div
                  key={t.num}
                  role="listitem"
                  className={`home-term-box home-term-${t.state}`}
                >
                  <span className="home-term-num">Kỳ {t.num}</span>
                  <strong className="home-num">{t.credits} TC</strong>
                  <small>
                    {t.state === "done" ? "Đã qua" : t.state === "now" ? "Hiện tại" : "Chưa tới"}
                  </small>
                </div>
              ))}
            </div>

            <div className="home-roadmap-foot">
              <div className="home-roadmap-legend">
                <span><i className="home-lg-dot home-c3" />Đã qua</span>
                <span><i className="home-lg-dot home-c1" />Hiện tại</span>
                <span><i className="home-lg-dot home-lg-cream" />Chưa tới</span>
              </div>
              <Link className="home-btn home-sm" href="/login">Xem lộ trình ngành của bạn →</Link>
            </div>
          </div>
        </div>

        {/* TAB 3: MỤC TIÊU HỌC BỔNG (đồng bộ trực tiếp với demo GPA) */}
        <div
          id="panel-goal"
          className="home-study-panel"
          role="tabpanel"
          aria-labelledby="tab-goal"
          hidden
        >
          <div className="home-goal-grid">
            <div className="home-card">
              <h3>Đặt mốc học bổng cho kỳ này</h3>
              <p style={{ margin: "6px 0 16px" }}>
                Kéo thanh trượt hoặc chọn nhanh mốc xếp loại — hệ thống đối chiếu trực tiếp với bảng điểm bạn vừa nhập ở tab Tính GPA.
              </p>

              <div className="home-goal-presets" role="group" aria-label="Chọn nhanh mục tiêu GPA">
                <button type="button" className="home-pill" data-goal-preset="2.5">2.50 · Khá</button>
                <button type="button" className="home-pill" data-goal-preset="3.2">3.20 · Giỏi</button>
                <button type="button" className="home-pill" data-goal-preset="3.6">3.60 · Xuất sắc</button>
              </div>

              <div className="home-target-box" style={{ marginTop: "18px" }}>
                <div className="home-target-head">
                  <label htmlFor="goalRangeSync">Mục tiêu GPA học kỳ này</label>
                  <b id="goalValSync" className="home-num">3.60 · Xuất sắc</b>
                </div>
                <input id="goalRangeSync" type="range" min="2.0" max="4.0" step="0.1" defaultValue="3.6" />
              </div>

              <div className="home-goal-metrics">
                <div className="home-goal-stat">
                  <span>GPA hiện tại</span>
                  <strong id="goalCurGpa" className="home-num">0.00</strong>
                </div>
                <div className="home-goal-stat">
                  <span>Khoảng cách</span>
                  <strong id="goalDiffVal" className="home-num">0.00</strong>
                </div>
              </div>
            </div>

            <div className="home-card home-out">
              <div>
                <div className="home-gpa-bubble" id="goalFoxyBubble">Kéo mốc mục tiêu để Foxy tính giúp bạn!</div>
              </div>
              <div>
                <div className="home-big home-num" id="goalBigVal">3.60<small> mục tiêu</small></div>
                <div className="home-bar"><i id="goalProgressBar" style={{ width: "0%" }}></i></div>
                <em id="goalAdviceText">Nhập điểm ở tab Tính GPA để xem gợi ý chi tiết.</em>
                <Link className="home-btn" style={{ marginTop: "12px" }} href="/login">Lưu mục tiêu vào Dashboard →</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
