import Link from "next/link";

export default function HomeArena() {
  return (
    <section className="home-sec" id="battleground">
      <h2>Đấu trường <mark>KMA</mark></h2>
      <p className="home-lead">
        Sau giờ học, vào trận cùng sinh viên Học viện hoặc khởi động nhanh với một bản mã Caesar 10 giây ngay bên cạnh.
      </p>

      <div className="home-arena-grid">
        {/* Trái: Thẻ giới thiệu Đấu trường (Battle Royale pixel nhiều người chơi) */}
        <div className="home-card home-arena-card">
          <div>
            <div className="home-arena-top">
              <div>
                <h3>Battle Royale Pixel</h3>
                <p style={{ marginTop: "6px" }}>
                  Vào đấu trường pixel nhiều người chơi: nhặt khiên, nhặt súng, sống sót đến cuối.
                </p>
              </div>
              <div className="home-arena-icons" aria-hidden="true">
                {/* Pixel shield SVG */}
                <svg viewBox="0 0 16 16" width="40" height="40" shapeRendering="crispEdges">
                  <rect x="3" y="1" width="10" height="2" fill="#291d19" />
                  <rect x="2" y="3" width="12" height="6" fill="#291d19" />
                  <rect x="3" y="9" width="10" height="2" fill="#291d19" />
                  <rect x="4" y="11" width="8" height="2" fill="#291d19" />
                  <rect x="6" y="13" width="4" height="2" fill="#291d19" />
                  <rect x="4" y="3" width="8" height="6" fill="#ffd979" />
                  <rect x="5" y="9" width="6" height="2" fill="#ffd979" />
                  <rect x="6" y="11" width="4" height="2" fill="#d8a63c" />
                  <rect x="7" y="4" width="2" height="5" fill="#8b0d26" />
                  <rect x="5" y="6" width="6" height="2" fill="#8b0d26" />
                </svg>
                {/* Pixel blaster SVG */}
                <svg viewBox="0 0 16 16" width="40" height="40" shapeRendering="crispEdges">
                  <rect x="1" y="5" width="13" height="4" fill="#291d19" />
                  <rect x="13" y="6" width="2" height="2" fill="#291d19" />
                  <rect x="2" y="6" width="10" height="2" fill="#c7ecfa" />
                  <rect x="3" y="9" width="4" height="5" fill="#291d19" />
                  <rect x="4" y="9" width="2" height="4" fill="#d8a63c" />
                  <rect x="7" y="9" width="3" height="2" fill="#291d19" />
                </svg>
              </div>
            </div>

            <div className="home-badge-slot" id="badgeSlot">
              <strong id="badgeTitle">HUY HIỆU ĐANG KHÓA</strong>
              <span id="badgeDesc" style={{ fontSize: "13.5px", fontWeight: "700" }}>
                Giải đúng bản mã bên phải để mở khóa!
              </span>
            </div>
          </div>

          <Link className="home-btn" href="/login">Vào Đấu trường →</Link>
        </div>

        {/* Phải: Mini-game giải mã 10 giây (giữ nguyên logic CTF) */}
        <div className="home-card home-term-card">
          <div className="home-term-head">
            <div className="home-room-dots"><i></i><i></i><i></i></div>
            <span style={{ marginLeft: "auto", color: "var(--cream)" }}>Thử một ván khởi động</span>
          </div>
          <div className="home-term-body">
            <div className="home-dim">&gt; thuật toán: Caesar dịch lùi 3 bước (-3)</div>
            <div>&gt; bản mã nhận được: <b style={{ color: "#fff7e8", fontSize: "17px" }}>N P D</b></div>
            <div className="home-dim">&gt; gợi ý: dịch ngược N→K, P→?, D→?</div>
            <form className="home-ctf-form" id="ctfForm" autoComplete="off">
              <input type="text" id="ctfInput" maxLength={6} placeholder="NHẬP 3 CHỮ CÁI..." aria-label="Đáp án giải mã" />
              <button className="home-btn home-ink" type="submit" style={{ borderColor: "var(--gy)" }}>Giải mã</button>
              <button className="home-btn home-sm" id="ctfHintBtn" type="button">Gợi ý</button>
            </form>
            <div className="home-ctf-status" id="ctfStatus"></div>
          </div>
        </div>
      </div>
    </section>
  );
}
