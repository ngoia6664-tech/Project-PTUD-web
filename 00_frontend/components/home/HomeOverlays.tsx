export default function HomeOverlays() {
  return (
    <>
      <div className="home-rail" aria-hidden="true">
      <div className="home-rail-track">
        <div className="home-rail-fill" id="railFill"></div>
        <div className="home-rail-fox" id="railFox"></div>
      </div>
      <div className="home-rail-label" id="railLabel">00% · CỔNG KMA</div>
      </div>
      <div className="home-cipher-toast" id="cipherToast" role="status" aria-live="polite">
      <div className="home-term-head">
        <div className="home-room-dots"><i></i><i></i><i></i></div>
        <span style={{ marginLeft: "auto", color: "var(--cream)" }}>kma-cipher // overdrive</span>
      </div>
      <pre id="cipherOut"></pre>
      </div>
    </>
  );
}
