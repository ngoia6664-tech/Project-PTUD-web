import type { CSSProperties } from "react";

export default function HomeRoom() {
  return (
    <>
      <section className="home-sec" id="khonggian">
      <h2>Góc học tập <mark>Ngày &amp; Đêm</mark> cùng Foxy</h2>
      <p className="home-lead">Kéo thanh trượt ở giữa để đổi nhanh chế độ ban ngày và cày deadline lúc 2h sáng. Bấm chọn trạng thái để xem Foxy sinh hoạt trong phòng.</p>
      <div className="home-room-grid">
        <div className="home-card home-room-frame">
          <div className="home-room-bar">
            <div className="home-room-dots"><i></i><i></i><i></i></div>
            <span>dashboard://foxy-room</span>
          </div>
          <div className="home-curtain" id="curtain" style={{ "--split": "52%" } as CSSProperties}>
            <div className="home-room-layer home-day">
              {/* eslint-disable-next-line @next/next/no-img-element */}
<img className="home-room-bg" src="/home/room-back-day.webp" alt="Phòng học Foxy ban ngày" />
              <div className="home-room-foxy" data-room-foxy></div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
<img className="home-room-desk" src="/home/room-back-day.webp" alt="" aria-hidden="true" />
              <span className="home-room-badge home-day">Chế độ sáng</span>
            </div>
            <div className="home-room-layer home-night">
              {/* eslint-disable-next-line @next/next/no-img-element */}
<img className="home-room-bg" src="/home/room-back-night.webp" alt="Phòng học Foxy ban đêm" />
              <div className="home-room-foxy" data-room-foxy></div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
<img className="home-room-desk" src="/home/room-back-night.webp" alt="" aria-hidden="true" />
              <span className="home-room-badge home-night">Cày đêm 02:00</span>
            </div>
            <div className="home-curtain-line">
              <div className="home-curtain-knob" aria-hidden="true">↔</div>
            </div>
          </div>
          <div className="home-room-controls">
            <div className="home-pose-pills" role="group" aria-label="Trạng thái Foxy trong phòng">
              <button className="home-pill" data-pose="code" aria-pressed="true" type="button">Gõ code</button>
              <button className="home-pill" data-pose="coffee" aria-pressed="false" type="button">Nạp cà phê</button>
              <button className="home-pill" data-pose="sleep" aria-pressed="false" type="button">Ngủ gật</button>
              <button className="home-pill" data-pose="react" aria-pressed="false" type="button">Hò reo!</button>
            </div>
            <span style={{ font: "700 12px var(--mono)", color: "var(--mute)" }}>Kéo vạch vàng để so sánh</span>
          </div>
        </div>
        <div className="home-steps-col" id="cachdung">
          <div className="home-step">
            <div className="home-n">1</div>
            <div>
              <h3>Đăng nhập gọn nhẹ</h3>
              <p>Dùng email sinh viên KMA hoặc Google, không phải cài đặt phần mềm.</p>
            </div>
          </div>
          <div className="home-step">
            <div className="home-n">2</div>
            <div>
              <h3>Dán bảng điểm từ cổng</h3>
              <p>Sao chép nguyên bảng điểm đào tạo, hệ thống tự tách môn, tín chỉ và thang 4.</p>
            </div>
          </div>
          <div className="home-step">
            <div className="home-n">3</div>
            <div>
              <h3>Theo dõi cả học kỳ</h3>
              <p>Xem lịch học hôm nay, tín chỉ còn lại, kho đề thi và nhắc hạn ôn tập cùng Foxy.</p>
            </div>
          </div>
        </div>
      </div>
      </section>
    </>
  );
}
