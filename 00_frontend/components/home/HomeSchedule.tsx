import Link from "next/link";

export default function HomeSchedule() {
  return (
    <>
      <section className="home-sec" id="lich">
      <h2>Hôm nay học phòng nào, <mark>ôn đề gì</mark></h2>
      <p className="home-lead">Đổi buổi học để xem bảng lật lịch và Foxy du hành; rê chuột hoặc bấm vào xấp tài liệu 2.5D để lật từng tờ cho Foxy thủ thư đóng dấu.</p>
      <div className="home-duo">
        <div className="home-card home-sched-card">
          <div>
            <div className="home-sched-top">
              <div>
                <h3>Bảng lịch học hôm nay</h3>
                <div className="home-shift-tabs" role="tablist" style={{ marginTop: "10px" }}>
                  <button role="tab" aria-selected="true" data-shift="sang" type="button">Buổi sáng</button>
                  <button role="tab" aria-selected="false" data-shift="chieu" type="button">Buổi chiều</button>
                  <button role="tab" aria-selected="false" data-shift="cuoituan" type="button">Cuối tuần</button>
                </div>
              </div>
              <button className="home-travel-btn" id="travelBtn" type="button" title="Bấm để Foxy phất cờ!">
                <span className="home-travel-sprite home-hurry" id="travelSprite"></span>
              </button>
            </div>
            <div className="home-board" id="schedBoard"></div>
          </div>
          <div className="home-credit-wrap">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
              <h3>Tiến độ chương trình</h3>
              <span className="home-num" style={{ font: "800 14px var(--mono)" }}>86 / 140 TC</span>
            </div>
            <div className="home-credit" aria-label="86 trên 140 tín chỉ">
              <i style={{ width: "57%", background: "var(--c3)" }}></i>
              <i style={{ width: "8%", background: "var(--acc2)" }}></i>
            </div>
            <p className="home-legend">Xanh lá: đã tích lũy · Vàng: đang học kỳ này</p>
          </div>
        </div>
        <div className="home-card home-vault-card" id="thuvien">
          <div className="home-vault-head">
            <div>
              <h3>Xấp tài liệu &amp; tin học vụ</h3>
              <p style={{ fontSize: "14px", marginTop: "4px" }}>Bấm một tờ để rút lên xem và đóng dấu kiểm duyệt.</p>
            </div>
            <button className="home-lib-btn" id="libBtn" type="button" title="Bấm để Foxy thủ thư vẫy tay hoặc đóng dấu">
              <span className="home-lib-sprite" id="libSprite"></span>
              <span className="home-lib-stamp-tag" id="libTag">ĐÃ DUYỆT ✓</span>
            </button>
          </div>
          <div className="home-fan-stack" id="fanStack">
            <article className="home-doc-sheet" data-idx="0" tabIndex={0}>
              <div className="home-doc-top"><strong>Tổng hợp Giải tích 1 &amp; Bài tập mẫu</strong><span className="home-chip home-c1">PDF</span></div>
              <p style={{ fontSize: "13.5px" }}>Đầy đủ công thức tích phân, chuỗi số và 40 câu trắc nghiệm hay ra thi.</p>
              <div className="home-doc-meta"><span>Đại cương · 2.4 MB</span><span>Bấm để rút tờ ↑</span></div>
            </article>
            <article className="home-doc-sheet" data-idx="1" tabIndex={0}>
              <div className="home-doc-top"><strong>Slide Mật mã học ứng dụng (Full)</strong><span className="home-chip home-c4">Slide</span></div>
              <p style={{ fontSize: "13.5px" }}>AES, RSA, chữ ký số và các bài lab thực hành mã hóa cơ bản.</p>
              <div className="home-doc-meta"><span>Chuyên ngành · ATTT</span><span>Bấm để rút tờ ↑</span></div>
            </article>
            <article className="home-doc-sheet" data-idx="2" tabIndex={0}>
              <div className="home-doc-top"><strong>Đề thi Mạng máy tính K18 có đáp án</strong><span className="home-chip home-c2">Đề thi</span></div>
              <p style={{ fontSize: "13.5px" }}>Tuyển tập 6 mã đề tự luận + bài tập chia subnet chi tiết từng bước.</p>
              <div className="home-doc-meta"><span>Phòng khảo thí · 2025</span><span>Bấm để rút tờ ↑</span></div>
            </article>
            <article className="home-doc-sheet home-picked" data-idx="3" tabIndex={0}>
              <div className="home-doc-top"><strong>Thông báo xét học bổng khuyến khích HK1</strong><span className="home-chip home-c3">Tin học vụ</span></div>
              <p style={{ fontSize: "13.5px" }}>Điều kiện GPA ≥ 3.20, điểm rèn luyện Tốt và hạn nộp hồ sơ tại Phòng CTSV.</p>
              <div className="home-doc-meta"><span>Cập nhật hôm nay</span><span>Đang mở ✓</span></div>
            </article>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span id="pickedCaption" style={{ font: "700 13px var(--mono)", color: "var(--mute)" }}>Đang xem: Thông báo xét học bổng HK1</span>
            <Link className="home-btn home-sm" href="/login">Mở kho tài liệu →</Link>
          </div>
        </div>
      </div>
      </section>
    </>
  );
}
