import Link from "next/link";

export default function HomeHeader() {
  return (
    <>
      <header className="home-top">
      <a className="home-logo" href="#cong">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2.5L4 5.5v6.2c0 4.9 3.4 8.7 8 9.8 4.6-1.1 8-4.9 8-9.8V5.5l-8-3z" fill="#8b0d26" stroke="#fff7e8" strokeWidth="2" />
          <path d="M12 7.2v6.6M9.2 10.5h5.6" stroke="#ffd979" strokeWidth="2.2" strokeLinecap="square" />
        </svg>
        KMA<i>Overall</i>
      </a>
      <nav aria-label="Mục lục">
        <a href="#hero-desk">Tổng quan</a>
        <a href="#gpa">Thử GPA</a>
        <a href="#khonggian">Không gian</a>
        <a href="#lich">Lịch &amp; Tài liệu</a>
        <a href="#battleground">Mật mã</a>
        <a href="#hoidap">Hỏi đáp</a>
      </nav>
      <div className="home-sp"></div>
      <button className="home-sfxBtn" id="sfxToggle" type="button" aria-pressed="true" title="Bật hoặc tắt hiệu ứng âm thanh">
        <svg id="sfxIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M15.5 8.5a5 5 0 010 7" /><path d="M19 5a9.5 9.5 0 010 14" />
        </svg>
        <span id="sfxText">Âm thanh: Bật</span>
      </button>
      <details className="home-menu">
        <summary>Mục lục</summary>
        <div>
          <a href="#hero-desk">Tổng quan</a>
          <a href="#gpa">Thử GPA</a>
          <a href="#khonggian">Không gian</a>
          <a href="#lich">Lịch &amp; Tài liệu</a>
          <a href="#battleground">Mật mã</a>
          <a href="#hoidap">Hỏi đáp</a>
        </div>
      </details>
      <Link className="home-btn" href="/login">Đăng nhập</Link>
      </header>
    </>
  );
}
