import type { CSSProperties } from "react";

export default function HomeRoom() {
  return (
    <section className="home-sec home-room-sec" id="khonggian">
      <div className="home-room-compact">
        <div className="home-room-intro">
          <h2>Gặp <mark>Foxy</mark> — Ngày &amp; Đêm</h2>
          <p className="home-lead" style={{ marginBottom: "14px" }}>
            Kéo vạch vàng để đổi góc học tập giữa ban ngày và cày đêm. Bấm chọn tư thế để xem Foxy sinh hoạt trong phòng.
          </p>
          <div className="home-pose-pills" role="group" aria-label="Trạng thái Foxy trong phòng">
            <button className="home-pill" data-pose="code" aria-pressed="true" type="button">Gõ code</button>
            <button className="home-pill" data-pose="coffee" aria-pressed="false" type="button">Nạp cà phê</button>
            <button className="home-pill" data-pose="sleep" aria-pressed="false" type="button">Ngủ gật</button>
            <button
              className="home-pill"
              data-pose="react"
              aria-pressed="false"
              type="button"
              aria-label="Foxy tạo dáng Cool ngầu"
            >
              Cool ngầu
            </button>
          </div>
        </div>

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
        </div>
      </div>
    </section>
  );
}
