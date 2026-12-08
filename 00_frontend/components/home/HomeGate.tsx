import Link from "next/link";

export default function HomeGate() {
  return (
    <>
      <section className="home-gate-stage" id="cong" aria-label="Cổng Học viện Kỹ thuật Mật mã">
      <div className="home-gate-sticky" id="gateSticky">
        <div className="home-hero-depth" id="hero-desk">
          <div className="home-hero">
            <div className="home-hero-copy">
              <div className="home-sticky-note" id="stickyNote" title="Bấm để đánh dấu xong, hoặc kéo đi chỗ khác">
                <b>Ghi chú KMA</b>
                <span>Nộp bài Lab Mật mã học trước 23:59</span>
                <div className="home-note-ok">XONG ✓</div>
              </div>
              <h1>Biết điểm.<br /><span>Chủ động</span> kỳ tới.</h1>
              <p className="home-lead0">Tính GPA thang 4, theo dõi lịch học từng ca, tìm đề thi đã kiểm duyệt và luyện thử thách mật mã dành riêng cho sinh viên Học viện Kỹ thuật Mật mã.</p>
              <div className="home-acts">
                <Link className="home-btn home-r" id="goLogin" href="/login">
                  Đăng nhập KMA Overall
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </Link>
                <a className="home-btn" href="#gpa">Tính GPA không cần đăng nhập</a>
              </div>
              <div className="home-kma-hint">
                <span>Gõ phím</span>
                <kbd data-k="K" id="hk0">K</kbd>
                <kbd data-k="M" id="hk1">M</kbd>
                <kbd data-k="A" id="hk2">A</kbd>
                <span>để mở chế độ Mật mã</span>
              </div>
            </div>
            <div className="home-heroCard" id="hc">
              <div className="home-say" id="say">Tách — mở sổ học kỳ!</div>
              <div className="home-fox-stage">
                <button className="home-fox-btn" id="fox" type="button" aria-label="Bấm để Foxy búng tay ra mã KMA">
                  <span className="home-fox-layer home-on" id="fl-idle"></span>
                  <span className="home-fox-layer" id="fl-blink"></span>
                  <span className="home-fox-layer" id="fl-glance"></span>
                  <span className="home-fox-layer" id="fl-snap"></span>
                </button>
                <div className="home-fox-fx" id="foxFx" aria-hidden="true"></div>
              </div>
              <div className="home-tabs" role="tablist" aria-label="Xem nhanh các công cụ">
                <button role="tab" aria-selected="true" data-p="p1" data-say="GPA 3.31 — kéo lên 3.60 nào!">GPA</button>
                <button role="tab" aria-selected="false" data-p="p2" data-say="07:00 có ca Mật mã học đấy!">Lịch học</button>
                <button role="tab" aria-selected="false" data-p="p3" data-say="Kho đề thi kiểm duyệt sẵn rồi!">Tài liệu</button>
              </div>
              <div className="home-pane" id="p1" role="tabpanel">
                <span className="home-mk">HK1 · 2026</span>
                <div className="home-hg"><b className="home-num">3.31</b><small>/ 4.00 GPA</small></div>
                <div className="home-bar"><i style={{ width: "82.75%" }}></i></div>
                <div className="home-hn">Mục tiêu Xuất sắc 3.60 · còn thiếu 0.29 điểm</div>
              </div>
              <div className="home-pane" id="p2" role="tabpanel" hidden>
                <span className="home-mk">THỨ 4</span>
                <div className="home-cls"><span>07:00 · Mật mã học ứng dụng</span><span className="home-chip home-c1">TA2-304</span></div>
                <div className="home-cls"><span>13:00 · Thực hành An toàn mạng</span><span className="home-chip home-c4">Lab B2</span></div>
                <div className="home-hn">Hôm nay có 2 ca · Foxy đã nhắc trước 15 phút</div>
              </div>
              <div className="home-pane" id="p3" role="tabpanel" hidden>
                <span className="home-mk">ĐÃ DUYỆT</span>
                <div className="home-cls"><span>Tổng hợp Giải tích 1</span><span className="home-chip home-c1">PDF</span></div>
                <div className="home-cls"><span>Đề thi Mạng máy tính K18</span><span className="home-chip home-c2">Đề thi</span></div>
                <div className="home-hn">Kiểm duyệt bởi cộng đồng sinh viên KMA</div>
              </div>
            </div>
          </div>
        </div>
        <div className="home-gate-doors" id="gateDoors" aria-hidden="true">
          <div className="home-gate-half home-left"><div className="home-gate-img"></div></div>
          <div className="home-gate-half home-right"><div className="home-gate-img"></div></div>
        </div>
        <div className="home-gate-placard" id="gatePlacard">
          <div className="home-gate-card">
            <h2>Học hết mình.<br /><mark>Chơi cùng nhau.</mark></h2>
            <p>Không gian số dành cho sinh viên Học viện Kỹ thuật Mật mã: tính GPA, xem lịch học, chia sẻ đề thi và thử thách mật mã.</p>
            <div className="home-gate-actions">
              <button className="home-btn home-ink" id="openGateBtn" type="button">
                Bước qua cổng KMA
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
              </button>
              <Link className="home-btn" href="/login">Vào thẳng cổng đăng nhập</Link>
            </div>
          </div>
          <div className="home-scroll-cue">Cuộn nhẹ xuống để mở cổng 2.5D ↓</div>
        </div>
      </div>
      </section>
    </>
  );
}
