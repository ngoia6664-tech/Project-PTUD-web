/** Ref-driven player: all frame numbers below are zero-based sheet cells. */
export function mountLibraryFoxy(hero: HTMLElement, sprite: HTMLElement) {
  const search = hero.querySelector<HTMLInputElement>("input[type=search]");
  const ask = hero.querySelector<HTMLButtonElement>(".library-hero-foxy-mode");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktop = window.matchMedia("(min-width: 1100px)");
  const sheet = new window.Image();
  let loaded = false;
  let disposed = false;
  let inView = false;
  let holding = search === document.activeElement;
  let pointerOnAsk = false;
  let focusOnAsk = false;
  let phase: "idle" | "micro" | "stamp" | "wave" = "idle";
  let frame = 0;
  let microIn = randomIdle();
  let stampIn = 14000;
  let frameIn = 0;
  let startedAt = 0;
  let timer: number | undefined;

  function randomIdle() { return 4000 + Math.random() * 2500; }

  function paint(index: number) {
    frame = index;
    sprite.style.backgroundPosition = `${(index % 5) * 25}% ${Math.floor(index / 5) * 50}%`;
  }

  function pause() {
    if (timer === undefined) return;
    window.clearTimeout(timer);
    timer = undefined;
    const elapsed = performance.now() - startedAt;
    microIn = Math.max(0, microIn - elapsed);
    stampIn = Math.max(0, stampIn - elapsed);
    frameIn = Math.max(0, frameIn - elapsed);
  }

  function schedule() {
    if (disposed || timer !== undefined || !loaded || motion.matches || !desktop.matches || !inView || document.hidden || holding) return;
    startedAt = performance.now();
    timer = window.setTimeout(advance, phase === "idle" ? Math.min(microIn, stampIn) : frameIn);
  }

  function rest() {
    phase = "idle";
    microIn = randomIdle();
    paint(0);
  }

  function advance() {
    pause();
    if (phase === "idle") {
      if (stampIn === 0) {
        phase = "stamp";
        stampIn = 14000;
        frameIn = 180;
        paint(5);
      } else {
        phase = "micro";
        frameIn = 380; // chớp mắt/liếc uể oải
        paint(1 + Math.floor(Math.random() * 3));
      }
    } else if (phase === "micro" || (phase === "stamp" && frame === 9) || (phase === "wave" && frame === 14)) {
      rest();
    } else {
      frameIn = 180;
      paint(frame + 1);
    }
    schedule();
  }

  function syncPlayback() {
    pause();
    if (disposed || !loaded) return;
    if (motion.matches) {
      rest();
      stampIn = 14000;
    } else if (holding) {
      paint(4);
    } else {
      schedule();
    }
  }

  function onSearchFocus() {
    pause();
    holding = true;
    phase = "idle";
    if (loaded) paint(motion.matches ? 0 : 4);
  }

  function onSearchBlur() {
    holding = false;
    rest();
    syncPlayback();
  }

  function wave() {
    if (!loaded || motion.matches || holding || !desktop.matches || !inView || document.hidden) return;
    pause();
    phase = "wave";
    frameIn = 180;
    paint(10);
    schedule();
  }

  function onAskEnter() {
    if (!pointerOnAsk && !focusOnAsk) wave();
    pointerOnAsk = true;
  }
  function onAskLeave() { pointerOnAsk = false; }
  function onAskFocus() {
    if (!pointerOnAsk && !focusOnAsk) wave();
    focusOnAsk = true;
  }
  function onAskBlur() { focusOnAsk = false; }

  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncPlayback();
  });
  observer.observe(hero);
  document.addEventListener("visibilitychange", syncPlayback);
  motion.addEventListener("change", syncPlayback);
  desktop.addEventListener("change", syncPlayback);
  search?.addEventListener("focus", onSearchFocus);
  search?.addEventListener("blur", onSearchBlur);
  ask?.addEventListener("pointerenter", onAskEnter);
  ask?.addEventListener("pointerleave", onAskLeave);
  ask?.addEventListener("focus", onAskFocus);
  ask?.addEventListener("blur", onAskBlur);

  sheet.onload = () => {
    if (disposed) return;
    loaded = sheet.naturalWidth === 2400 && sheet.naturalHeight === 1200;
    if (loaded) {
      sprite.style.backgroundImage = `url("${sheet.src}")`;
      paint(0);
      syncPlayback();
    }
  };
  sheet.onerror = () => { loaded = false; pause(); };
  sheet.src = "/foxy-library/sheet-librarian.webp?v=bored2"; // đổi v khi vẽ lại ảnh (header cache 1 ngày)

  return () => {
    disposed = true;
    pause();
    observer.disconnect();
    document.removeEventListener("visibilitychange", syncPlayback);
    motion.removeEventListener("change", syncPlayback);
    desktop.removeEventListener("change", syncPlayback);
    search?.removeEventListener("focus", onSearchFocus);
    search?.removeEventListener("blur", onSearchBlur);
    ask?.removeEventListener("pointerenter", onAskEnter);
    ask?.removeEventListener("pointerleave", onAskLeave);
    ask?.removeEventListener("focus", onAskFocus);
    ask?.removeEventListener("blur", onAskBlur);
    sheet.onload = null;
    sheet.onerror = null;
  };
}
