import Link from "next/link";

export default function HomeGpaDemo() {
  return (
    <>
      <section className="home-sec" id="gpa">
      <h2 className="home-rv">Thử tính <mark>GPA</mark> &amp; chiến thuật học bổng</h2>
      <p className="home-lead home-rv">Nhập trực tiếp hoặc bấm dán thử bảng điểm mẫu KMA. Kéo thanh mục tiêu để biết cần cải thiện bao nhiêu — Foxy sẽ soi từng điểm giúp bạn.</p>
      <div className="home-demo">
        <div className="home-card home-rv">
          <h3>Bảng điểm học kỳ</h3>
          <div className="home-gpa-tools">
            <button className="home-btn home-ink home-sm" id="pasteSample" type="button">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><rect x="8" y="4" width="12" height="16" /><path d="M4 8v12h12" /></svg>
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
      </section>
    </>
  );
}
