import Link from "next/link";

export default function HomeCtf() {
  return (
    <>
      <section className="home-sec" id="battleground">
      <h2>Thử giải mã <mark>10 giây</mark> kiểu KMA</h2>
      <p className="home-lead">Ngoài học tập, KMA Overall còn có Đấu trường Battleground và thử thách mật mã. Giải nhanh bản mã Caesar bên dưới để mở khóa huy hiệu đầu tiên.</p>
      <div className="home-ctf-grid">
        <div className="home-card home-term-card">
          <div className="home-term-head">
            <div className="home-room-dots"><i></i><i></i><i></i></div>
            <span style={{ marginLeft: "auto", color: "var(--cream)" }}>kma-cipher // level-01</span>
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
        <div className="home-card home-arena-card">
          <div>
            <h3>Đấu trường &amp; Cộng đồng KMA</h3>
            <p style={{ marginTop: "6px" }}>Thi đấu sinh tồn theo lượt trên bản đồ, giải bài tập bảo mật, tìm đồng đội làm đồ án và leo bảng xếp hạng cùng sinh viên toàn trường.</p>
          </div>
          <div className="home-badge-slot" id="badgeSlot">
            <strong id="badgeTitle">HUY HIỆU ĐANG KHÓA</strong>
            <span id="badgeDesc" style={{ fontSize: "13.5px", fontWeight: "700" }}>Giải đúng bản mã bên trái để mở khóa!</span>
          </div>
          <Link className="home-btn" href="/login">Vào Battleground &amp; Cộng đồng →</Link>
        </div>
      </div>
      </section>
    </>
  );
}
