/* Hành vi trang Home (chuyển từ mock student-neo-home-v3): cổng 2.5D, Foxy, demo GPA, phòng ngày/đêm, lịch, tài liệu, CTF, K-M-A.
   initHome(root) gắn mọi listener/timer/rAF vào root và trả về hàm dọn. Không chạy ở SSR (chỉ gọi trong useEffect). */

type Clip = { file: string; cols: number; rows: number; frames: number; ms: number };

const A = "/home/";
const AUTH_CLIPS: Record<string, Clip> = {
  idle: { file: A + "foxy-sit-idle.webp", cols: 8, rows: 4, frames: 32, ms: 42 },
  blink: { file: A + "foxy-sit-blink.webp", cols: 4, rows: 3, frames: 12, ms: 42 },
  glance: { file: A + "foxy-sit-glance.webp", cols: 4, rows: 5, frames: 19, ms: 95 },
  snap: { file: A + "foxy-sit-snap.webp", cols: 4, rows: 4, frames: 16, ms: 72 },
};
const GPA_CLIPS: Record<string, Clip> = {
  lens: { file: A + "foxy-study-lens.webp", cols: 5, rows: 2, frames: 10, ms: 210 },
  flip: { file: A + "foxy-study-flip.webp", cols: 5, rows: 2, frames: 10, ms: 200 },
  react: { file: A + "foxy-hero-react.webp", cols: 4, rows: 2, frames: 8, ms: 130 },
  coffee: { file: A + "foxy-hero-coffee.webp", cols: 4, rows: 3, frames: 12, ms: 165 },
  sleep: { file: A + "foxy-hero-sleep.webp", cols: 4, rows: 3, frames: 12, ms: 230 },
};
const ROOM_CLIPS: Record<string, Clip> = {
  code: { file: A + "foxy-hero-code.webp", cols: 4, rows: 3, frames: 12, ms: 125 },
  coffee: { file: A + "foxy-hero-coffee.webp", cols: 4, rows: 3, frames: 12, ms: 155 },
  sleep: { file: A + "foxy-hero-sleep.webp", cols: 4, rows: 3, frames: 12, ms: 240 },
  react: { file: A + "foxy-hero-react.webp", cols: 4, rows: 2, frames: 8, ms: 120 },
};
const TAG_SETS: [string, string, number, number, number][][] = [
  [["<kma/>", "y", -48, -84, -8], ["3.60 GPA", "g", -62, -28, 5], ["0x4B4D41", "b", 56, -88, 7], ["{ ok: true }", "", 64, -34, -6]],
  [["TA2-304", "y", -52, -82, 6], ["07:00 CA1", "b", 54, -84, -7], ["ĐÚNG GIỜ ✓", "g", -30, -30, -4], ["KMA.EDU", "", 62, -32, 5]],
  [["GIẢI TÍCH.PDF", "y", -56, -86, -6], ["ĐỀ THI K18", "g", 54, -82, 7], ["ĐÃ DUYỆT ✓", "b", -24, -34, 4], ["SLIDE.PPT", "", 60, -30, -5]],
];
const G: Record<string, number> = { "A+": 4.0, A: 3.8, "B+": 3.5, B: 3.0, "C+": 2.4, C: 2.0, "D+": 1.5, D: 1.0, F: 0.0 };
const KMA_SAMPLE: [string, string, number][] = [
  ["Mật mã học ứng dụng", "A", 3],
  ["An toàn mạng máy tính", "A+", 3],
  ["Giải tích 1", "B+", 3],
  ["Cấu trúc dữ liệu & GT", "A", 3],
  ["Hệ điều hành Linux", "B+", 2],
];
const SHIFTS: Record<string, { pose: string; rows: [string, string, string, string][] }> = {
  sang: {
    pose: "hurry",
    rows: [
      ["07:00 – 08:50", "Mật mã học ứng dụng", "TA2-304", "c1"],
      ["09:00 – 10:50", "Cấu trúc dữ liệu & Giải thuật", "TA1-202", "c4"],
      ["11:00", "Thông báo dạy bù Giải tích 2", "Mới", "c2"],
    ],
  },
  chieu: {
    pose: "watch",
    rows: [
      ["13:00 – 14:50", "Thực hành An toàn mạng", "Lab B2-101", "c3"],
      ["15:00 – 16:50", "Tự học & ôn đề giữa kỳ", "Thư viện KMA", "c1"],
      ["17:15", "Sinh hoạt CLB An toàn thông tin", "Hội trường", "c4"],
    ],
  },
  cuoituan: {
    pose: "sleep",
    rows: [
      ["Thứ 7 · 09:00", "Luyện CTF Battleground cùng team", "Online", "c2"],
      ["Chủ nhật", "Không có lịch lên lớp — nghỉ ngơi!", "Trống lịch", "c3"],
      ["Nhắc nhẹ", "Chuẩn bị slide thuyết trình thứ 2", "Ghi chú", "c1"],
    ],
  },
};
const RAIL_SECTIONS: [string, string][] = [
  ["cong", "CỔNG KMA"],
  ["tintuc", "TIN TỨC"],
  ["hoctap", "HỌC TẬP"],
  ["lich", "LỊCH & TÀI LIỆU"],
  ["battleground", "ĐẤU TRƯỜNG"],
  ["khonggian", "GẶP FOXY"],
  ["hoidap", "HỎI ĐÁP"],
];

const bgPos = (c: Clip, frame: number) => {
  const col = frame % c.cols, row = Math.floor(frame / c.cols);
  return `${c.cols > 1 ? (col * 100) / (c.cols - 1) : 0}% ${c.rows > 1 ? (row * 100) / (c.rows - 1) : 0}%`;
};
const retrigger = (el: HTMLElement, cls: string) => {
  el.classList.remove(cls);
  void el.offsetWidth; // ép reflow để animation chạy lại (chỉ trong handler, không trong rAF)
  el.classList.add(cls);
};

export function initHome(root: HTMLElement): () => void {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = () => matchMedia("(max-width: 960px)").matches;

  /* ---- tiện ích dọn dẹp ---- */
  let disposed = false;
  const ac = new AbortController();
  const timeouts = new Set<number>();
  const intervals = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timeouts.delete(id); if (!disposed) fn(); }, ms);
    timeouts.add(id);
    return id;
  };
  const cancel = (id: number) => { clearTimeout(id); timeouts.delete(id); };
  function on<E extends Event>(t: EventTarget, ev: string, fn: (e: E) => void, opts: AddEventListenerOptions = {}) {
    t.addEventListener(ev, fn as EventListener, { ...opts, signal: ac.signal });
  }
  const q = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const qa = <T extends Element = HTMLElement>(sel: string) => Array.from(root.querySelectorAll<T>(sel));
  const $ = (id: string) => q("#" + id);

  /* ==================== 1. SFX (Web Audio) ==================== */
  let soundOn = true;
  let audioCtx: AudioContext | null = null;
  function ctx() {
    if (!soundOn) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function tone(freq: number, dur: number, type: OscillatorType = "triangle", vol = 0.07, delay = 0, endFreq: number | null = null) {
    const c = ctx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  const sfx = {
    click() { tone(520, 0.055, "square", 0.04, 0, 280); },
    tab() { tone(360, 0.06, "triangle", 0.055, 0, 560); },
    snap() { tone(880, 0.04, "triangle", 0.06, 0, 1480); tone(1220, 0.05, "sine", 0.05, 0.03, 640); },
    stamp() { tone(145, 0.14, "sawtooth", 0.08, 0, 48); tone(90, 0.12, "triangle", 0.07, 0.02, 42); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, "triangle", 0.06, i * 0.065)); },
  };

  const sfxToggle = $("sfxToggle");
  const sfxText = $("sfxText");
  on(sfxToggle, "click", () => {
    soundOn = !soundOn;
    sfxToggle.setAttribute("aria-pressed", String(soundOn));
    sfxText.textContent = soundOn ? "Âm thanh: Bật" : "Âm thanh: Tắt";
    if (soundOn) sfx.tab();
  });

  /* ==================== 3. FOXY HERO (idle/blink/glance/snap) ==================== */
  const foxLayers: Record<string, HTMLElement> = {};
  Object.entries(AUTH_CLIPS).forEach(([k, cfg]) => {
    const el = $("fl-" + k);
    el.style.backgroundImage = `url("${cfg.file}")`;
    el.style.backgroundSize = `${cfg.cols * 100}% ${cfg.rows * 100}%`;
    foxLayers[k] = el;
  });
  const foxFx = $("foxFx");
  const sayEl = $("say");
  let foxState = "idle", foxFrame = 0, foxTimer = 0, idleCycles = 0;
  let foxPending: string | null = null;
  let currentTabIdx = 0;

  function setFoxLayer(name: string, frame: number) {
    Object.keys(foxLayers).forEach((k) => foxLayers[k].classList.toggle("home-on", k === name));
    foxLayers[name].style.backgroundPosition = bgPos(AUTH_CLIPS[name], frame);
  }
  function spawnFoxTags() {
    const set = TAG_SETS[currentTabIdx % TAG_SETS.length];
    foxFx.innerHTML = "";
    set.forEach(([txt, cls, tx, ty, rot]) => {
      const s = document.createElement("span");
      s.className = "home-fox-tag" + (cls ? " home-" + cls : "");
      s.textContent = txt;
      s.style.setProperty("--tx", tx + "px");
      s.style.setProperty("--ty", ty + "px");
      s.style.setProperty("--rot", rot + "deg");
      foxFx.appendChild(s);
      later(() => s.remove(), 1000);
    });
  }
  function requestHeroFox(action: string) {
    if (reduce) return;
    if (foxState === "snap") return;
    if (action === "snap") {
      foxState = "snap"; foxFrame = 0; foxPending = null;
      cancel(foxTimer);
      stepHeroFox();
    } else {
      foxPending = action;
    }
  }
  function stepHeroFox() {
    if (reduce) { setFoxLayer("idle", 0); return; }
    const cfg = AUTH_CLIPS[foxState];
    setFoxLayer(foxState, foxFrame);
    if (foxState === "snap" && foxFrame === 5) { sfx.snap(); spawnFoxTags(); }
    const wait = foxState === "glance" && (foxFrame === 6 || foxFrame === 10) ? 320 : cfg.ms;
    foxFrame++;
    if (foxFrame >= cfg.frames) {
      foxFrame = 0;
      if (foxState === "idle") {
        idleCycles++;
        if (foxPending) { foxState = foxPending; foxPending = null; }
        else if (idleCycles >= 3) { idleCycles = 0; foxState = "blink"; }
      } else {
        foxState = foxPending || "idle";
        foxPending = null;
      }
    }
    foxTimer = later(stepHeroFox, wait);
  }
  if (!reduce) stepHeroFox(); else setFoxLayer("idle", 0);

  on(q("#fox"), "click", () => {
    sayEl.textContent = "Tách! Mã 0x4B4D41 sẵn sàng!";
    requestHeroFox("snap");
  });

  const heroTabs = qa(".home-tabs button");
  const heroPanes = qa(".home-pane");
  heroTabs.forEach((b, idx) => {
    on(b, "click", () => {
      currentTabIdx = idx;
      sfx.tab();
      heroTabs.forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      heroPanes.forEach((p) => {
        p.hidden = p.id !== b.dataset.p;
        p.classList.remove("home-in");
        if (!p.hidden) { void p.offsetWidth; p.classList.add("home-in"); }
      });
      sayEl.textContent = b.dataset.say ?? "";
      requestHeroFox("glance");
    });
  });

  /* Sticky note: bấm = xong, kéo = dời */
  const note = $("stickyNote");
  let draggingNote = false, movedNote = false, nx0 = 0, ny0 = 0, ox = 0, oy = 0;
  on<PointerEvent>(note, "pointerdown", (e) => {
    draggingNote = true; movedNote = false;
    nx0 = e.clientX - ox; ny0 = e.clientY - oy;
    note.setPointerCapture(e.pointerId);
  });
  on<PointerEvent>(note, "pointermove", (e) => {
    if (!draggingNote) return;
    const dx = e.clientX - nx0, dy = e.clientY - ny0;
    if (Math.hypot(dx - ox, dy - oy) > 5) movedNote = true;
    ox = Math.max(-180, Math.min(240, dx));
    oy = Math.max(-60, Math.min(180, dy));
    note.style.transform = `translate(${ox}px,${oy}px) rotate(${ox > 0 ? 4 : -3}deg)`;
  });
  on(note, "pointerup", () => {
    if (!draggingNote) return;
    draggingNote = false;
    if (!movedNote) { note.classList.toggle("home-done"); sfx.click(); }
  });

  /* ==================== 2. CỔNG 2.5D + REVEAL (target/current lerp, 1 vòng rAF chung) ==================== */
  const gateStage = $("cong");
  const gateSticky = $("gateSticky");
  const gateDoors = $("gateDoors");
  const gatePlacard = $("gatePlacard");
  const heroDepth = $("hero-desk");
  let gateOpenedOnce = false;
  let gApplied = -1, stageTop = 0, maxScroll = 1, tgt = 0, cur = 0, gRaf = 0, gLast = 0, settleTimer = 0;
  let gAnim: { from: number; to: number; t0: number; dur: number } | null = null;
  const gateOff = () => reduce || isMobile();
  const openCurve = (raw: number) => Math.min(1, Math.pow(raw * 1.18, 0.92));
  function measureGate() { // chỉ đo khi resize, không đo trong vòng rAF
    stageTop = gateStage.offsetTop;
    maxScroll = Math.max(1, gateStage.offsetHeight - window.innerHeight);
  }
  const rawAt = (y: number) => Math.min(1, Math.max(0, (y - stageTop) / maxScroll));
  function applyGate(o: number) {
    const heroIn = Math.min(1, Math.max(0, (o - 0.28) / 0.52));
    gateSticky.style.setProperty("--open", o.toFixed(4));
    gateSticky.style.setProperty("--hero-in", heroIn.toFixed(4));
    // hysteresis: ngưỡng bật/tắt lệch nhau để không nhấp nháy
    const opened = gateDoors.classList.contains("home-opened");
    if (!opened && o > 0.72) gateDoors.classList.add("home-opened");
    else if (opened && o < 0.62) gateDoors.classList.remove("home-opened");
    const gone = gatePlacard.classList.contains("home-gone");
    if (!gone && o > 0.26) gatePlacard.classList.add("home-gone");
    else if (gone && o < 0.2) gatePlacard.classList.remove("home-gone");
    if (o > 0.72) heroDepth.classList.add("home-revealed");
    if (o > 0.9 && !gateOpenedOnce) { gateOpenedOnce = true; requestHeroFox("snap"); }
  }

  type RvItem = { el: HTMLElement; mark: boolean; top: number; cur: number; tgt: number; on: boolean; lag: number };
  const rvItems: RvItem[] = reduce ? [] : qa("#gpa .home-rv").map((el) => ({
    el, mark: !!el.querySelector("mark"), top: 0, cur: 1, tgt: 1, on: false,
    lag: el.classList.contains("home-out") ? 0.14 : el.classList.contains("home-lead") ? 0.06 : 0,
  }));
  const docTop = (el: HTMLElement | null) => { let y = 0; for (; el; el = el.offsetParent as HTMLElement | null) y += el.offsetTop; return y; };
  function rvTarget(it: RvItem) {
    const vh = window.innerHeight, v = it.top - window.scrollY;
    const raw = Math.min(1, Math.max(0, (vh * 0.88 - v) / (vh * 0.3)));
    return Math.min(1, Math.max(0, (raw - it.lag) / (1 - it.lag)));
  }
  function rvApply(it: RvItem) {
    const p = it.cur, moving = p < 1;
    if (moving !== it.on) {
      it.on = moving;
      it.el.classList.toggle("home-is-mv", moving);
      it.el.style.willChange = moving ? "transform, opacity" : "";
    }
    it.el.style.setProperty("--p", p.toFixed(4));
    if (it.mark) it.el.style.setProperty("--m", Math.min(1, Math.max(0, (p - 0.5) * 2)).toFixed(4));
  }
  function revealStep(dt: number) {
    let busy = false;
    const k = 1 - Math.pow(0.91, dt / 16.7);
    for (const it of rvItems) {
      if (it.cur === it.tgt) continue;
      it.cur += (it.tgt - it.cur) * k;
      if (Math.abs(it.tgt - it.cur) < 0.0005) it.cur = it.tgt; else busy = true;
      rvApply(it);
    }
    return busy;
  }
  function gateTick(now: number) {
    gRaf = 0;
    if (disposed) return;
    const dt = Math.min(64, now - gLast); gLast = now;
    if (gAnim) {
      const k = Math.min(1, (now - gAnim.t0) / gAnim.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // easeInOutCubic
      window.scrollTo({ top: gAnim.from + (gAnim.to - gAnim.from) * e, behavior: "instant" });
      if (k >= 1) gAnim = null;
    }
    cur += (tgt - cur) * (1 - Math.pow(0.91, dt / 16.7)); // ~0.09/khung ở 60Hz, đều ở 120Hz
    if (Math.abs(tgt - cur) < 0.0005) cur = tgt;
    if (cur !== gApplied && !gateOff()) { gApplied = cur; applyGate(cur); }
    const rvBusy = revealStep(dt);
    if (cur !== tgt || gAnim || rvBusy) gRaf = requestAnimationFrame(gateTick);
  }
  function kickGate() { if (!gRaf && !disposed) { gLast = performance.now(); gRaf = requestAnimationFrame(gateTick); } }
  function animateScrollTo(y: number, dur: number) {
    gAnim = { from: window.scrollY, to: y, t0: performance.now(), dur };
    kickGate();
  }
  function measureReveal() { for (const it of rvItems) it.top = docTop(it.el); }
  function updateReveal() { // chỉ đặt đích
    let any = false;
    for (const it of rvItems) { const t = rvTarget(it); if (t !== it.tgt) { it.tgt = t; any = true; } }
    if (any) kickGate();
  }
  function updateGate() { // gọi từ scroll/resize: chỉ cập nhật đích
    if (gateOff()) {
      gateSticky.style.setProperty("--open", "1");
      gateSticky.style.setProperty("--hero-in", "1");
      heroDepth.classList.add("home-revealed");
      return;
    }
    tgt = openCurve(rawAt(window.scrollY));
    kickGate();
    const isTouchOrMobile = matchMedia("(pointer: coarse)").matches || matchMedia("(max-width: 1024px)").matches;
    if (!gAnim && !isTouchOrMobile) { // ngừng cuộn 150ms mà cổng lưng chừng thì tự hoàn thành (chỉ desktop/chuột)
      cancel(settleTimer);
      settleTimer = later(() => {
        const raw = rawAt(window.scrollY), y = window.scrollY;
        if (gAnim || y < stageTop || y > stageTop + maxScroll) return;
        const o = openCurve(raw);
        if (o > 0.08 && o < 0.92) animateScrollTo(stageTop + (raw > 0.5 ? maxScroll : 0), 450);
      }, 150);
    }
  }
  // người dùng chạm vào cuộn thì hủy animation tự động (không chặn cuộn)
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach((ev) =>
    on(window, ev, () => { gAnim = null; }, { passive: true }));

  on(q("#openGateBtn"), "click", () => {
    sfx.tab();
    if (gateOff()) return;
    measureGate();
    animateScrollTo(stageTop + maxScroll, reduce ? 1 : 900);
  });

  if (matchMedia("(pointer:fine)").matches && !reduce) {
    on<PointerEvent>(gateStage, "pointermove", (e) => {
      const r = gateStage.getBoundingClientRect();
      gateSticky.style.setProperty("--mx", (((e.clientX - r.left) / r.width - 0.5) * 2).toFixed(3));
      gateSticky.style.setProperty("--my", (((e.clientY - r.top) / r.height - 0.5) * 2).toFixed(3));
    });
  }

  /* ==================== 4. GPA CHIẾN THUẬT ==================== */
  const rowsEl = $("rows");
  const gv = $("gv"), gb = $("gb"), gt = $("gt"), stamp = $("stamp"), gpaOut = $("gpaOut");
  const targetRange = $("targetRange") as HTMLInputElement;
  const targetVal = $("targetVal");
  const gpaFoxy = $("gpaFoxy");
  const gpaBubble = $("gpaBubble");
  const scanBeam = $("scanBeam");
  let gpaClip = "lens", gpaFrame = 0, stampTimer = 0;
  let gpaInView = true;

  function paintGpaFox() { gpaFoxy.style.backgroundPosition = bgPos(GPA_CLIPS[gpaClip], gpaFrame); }
  function setGpaClip(name: string) {
    if (gpaClip === name && gpaFoxy.style.backgroundImage) return;
    gpaClip = name; gpaFrame = 0;
    const c = GPA_CLIPS[name];
    gpaFoxy.style.backgroundImage = `url("${c.file}")`;
    gpaFoxy.style.backgroundSize = `${c.cols * 100}% ${c.rows * 100}%`;
    paintGpaFox();
  }
  function tickGpaFox() {
    if (reduce) return;
    if (gpaInView && !document.hidden) {
      gpaFrame = (gpaFrame + 1) % GPA_CLIPS[gpaClip].frames;
      paintGpaFox();
    }
    later(tickGpaFox, GPA_CLIPS[gpaClip].ms);
  }
  const rankName = (v: number) => (v >= 3.6 ? "Xuất sắc" : v >= 3.2 ? "Giỏi" : v >= 2.5 ? "Khá" : "Trung bình");

  /* ---- Tab Học tập + đồng bộ Mục tiêu học bổng ---- */
  const studyTabs = qa<HTMLButtonElement>(".home-study-tabs [role=tab]");
  const studyPanels = qa<HTMLElement>(".home-study-panel");
  const studyPanelsWrap = $("studyPanels");
  const goalRangeSync = $("goalRangeSync") as HTMLInputElement | null;
  const goalValSync = $("goalValSync");
  const goalCurGpa = $("goalCurGpa");
  const goalDiffVal = $("goalDiffVal");
  const goalBigVal = $("goalBigVal");
  const goalProgressBar = $("goalProgressBar");
  const goalAdviceText = $("goalAdviceText");
  const goalFoxyBubble = $("goalFoxyBubble");
  const goalPresets = qa<HTMLButtonElement>("[data-goal-preset]");

  function lockStudyHeight() {
    if (!studyPanelsWrap || isMobile()) {
      if (studyPanelsWrap) studyPanelsWrap.style.minHeight = "";
      return;
    }
    const gpaPanel = $("panel-gpa");
    if (gpaPanel && !gpaPanel.hidden && gpaPanel.offsetHeight > 0) {
      studyPanelsWrap.style.minHeight = gpaPanel.offsetHeight + "px";
    }
  }
  function activateStudyTab(tab: HTMLButtonElement) {
    sfx.tab();
    const targetId = tab.getAttribute("aria-controls");
    studyTabs.forEach((t) => {
      const onTab = t === tab;
      t.setAttribute("aria-selected", String(onTab));
      t.tabIndex = onTab ? 0 : -1;
    });
    studyPanels.forEach((p) => {
      const show = p.id === targetId;
      p.hidden = !show;
      p.classList.toggle("home-active", show);
    });
    measureAll();
  }
  studyTabs.forEach((tab, idx) => {
    on(tab, "click", () => activateStudyTab(tab));
    on<KeyboardEvent>(tab, "keydown", (e) => {
      let next = -1;
      if (e.key === "ArrowRight") next = (idx + 1) % studyTabs.length;
      else if (e.key === "ArrowLeft") next = (idx - 1 + studyTabs.length) % studyTabs.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = studyTabs.length - 1;
      if (next >= 0) {
        e.preventDefault();
        studyTabs[next].focus();
        activateStudyTab(studyTabs[next]);
      }
    });
  });

  function syncGoalTab(v: number, tc: number, goal: number, advice: string, bubble: string) {
    if (goalRangeSync && goalRangeSync.value !== String(goal)) goalRangeSync.value = String(goal);
    if (goalValSync) goalValSync.textContent = `${goal.toFixed(2)} · ${rankName(goal)}`;
    if (goalCurGpa) goalCurGpa.textContent = tc ? v.toFixed(2) : "0.00";
    if (goalDiffVal) {
      const d = goal - v;
      goalDiffVal.textContent = !tc ? "—" : d <= 0 ? "Đạt ✓" : `-${d.toFixed(2)}`;
    }
    if (goalBigVal && goalBigVal.firstChild) goalBigVal.firstChild.nodeValue = goal.toFixed(2);
    if (goalProgressBar) goalProgressBar.style.width = Math.min(100, goal > 0 ? (v / goal) * 100 : 0) + "%";
    if (goalAdviceText) goalAdviceText.textContent = advice;
    if (goalFoxyBubble) goalFoxyBubble.textContent = bubble;
    goalPresets.forEach((b) => {
      b.setAttribute("aria-pressed", String(Math.abs(+(b.dataset.goalPreset ?? 0) - goal) < 0.05));
    });
  }
  if (goalRangeSync) {
    on(goalRangeSync, "input", () => {
      targetRange.value = goalRangeSync.value;
      calc(false);
    });
  }
  goalPresets.forEach((b) => on(b, "click", () => {
    sfx.click();
    const val = b.dataset.goalPreset ?? "3.6";
    targetRange.value = val;
    if (goalRangeSync) goalRangeSync.value = val;
    calc(false);
  }));

  function addRow(name: string, grade: string, credits: number) {
    const d = document.createElement("div");
    d.className = "home-row";
    d.innerHTML = `
    <input type="text" aria-label="Tên môn học">
    <select aria-label="Điểm chữ">${Object.keys(G).map((k) => `<option${k === grade ? " selected" : ""}>${k}</option>`).join("")}</select>
    <input type="number" min="1" max="6" aria-label="Số tín chỉ">
    <button class="home-del-btn" type="button" aria-label="Xóa môn">×</button>`;
    d.querySelector<HTMLInputElement>("input[type=text]")!.value = name; // gán qua DOM, không nội suy vào HTML
    d.querySelector<HTMLInputElement>("input[type=number]")!.value = String(credits);
    rowsEl.appendChild(d); // listener ủy quyền ở rowsEl
  }
  on(rowsEl, "click", (e) => {
    const del = (e.target as HTMLElement).closest(".home-del-btn");
    if (!del) return;
    del.closest(".home-row")?.remove();
    sfx.click();
    calc(true);
  });
  on(rowsEl, "input", () => calc(true));

  function calc(animateStamp = false) {
    let sum = 0, tc = 0;
    rowsEl.querySelectorAll(".home-row").forEach((r) => {
      const sel = r.querySelector("select")!;
      const cr = r.querySelector<HTMLInputElement>("input[type=number]")!;
      const c = Math.max(0, +cr.value || 0);
      sum += G[sel.value] * c;
      tc += c;
    });
    const v = tc ? sum / tc : 0;
    const goal = +targetRange.value;
    targetVal.textContent = `${goal.toFixed(2)} · ${rankName(goal)}`;
    gv.firstChild!.nodeValue = v.toFixed(2);
    gb.style.width = Math.min(100, (v / 4) * 100) + "%";

    if (!tc) {
      gt.textContent = "Thêm ít nhất 1 môn để bắt đầu tính.";
      gpaBubble.textContent = "Bảng điểm trống trơn kìa!";
      setGpaClip("flip");
      syncGoalTab(v, tc, goal, gt.textContent, gpaBubble.textContent);
      return;
    }
    const diff = goal - v;
    stamp.classList.remove("home-warn", "home-info");
    if (v >= goal && v >= 3.6) {
      stamp.textContent = "SĂN HỌC BỔNG!";
      gt.textContent = `Vượt mục tiêu ${goal.toFixed(2)}! Giữ phong độ này tới cuối kỳ nhé.`;
      gpaBubble.textContent = "Đỉnh chóp! Xuất sắc thẳng tiến!";
      setGpaClip("react");
    } else if (v >= goal) {
      stamp.textContent = "ĐẠT MỤC TIÊU!";
      gt.textContent = `Đã chạm mốc ${goal.toFixed(2)} (${rankName(v)}). Tổng ${tc} tín chỉ.`;
      gpaBubble.textContent = "Ổn áp luôn, làm thêm ly cà phê!";
      setGpaClip("coffee");
    } else if (v >= 2.5) {
      stamp.textContent = "CÒN THIẾU " + diff.toFixed(2);
      stamp.classList.add("home-info");
      const needPts = Math.ceil((diff * tc) / 0.5);
      gt.textContent = `Thiếu ${diff.toFixed(2)} để tới ${goal.toFixed(2)} — nâng khoảng ${Math.max(1, Math.min(4, needPts))} môn thêm nửa bậc điểm.`;
      gpaBubble.textContent = "Để Foxy soi xem kéo môn nào lên A…";
      setGpaClip("lens");
    } else {
      stamp.textContent = "BÁO ĐỘNG ĐỎ!";
      stamp.classList.add("home-warn");
      gt.textContent = `Dưới 2.50 (${v.toFixed(2)}). Ưu tiên ôn gấp các môn 3 tín chỉ để kéo GPA!`;
      gpaBubble.textContent = "Ôi zời ơi… bật chế độ ôn thi gấp!";
      setGpaClip("sleep");
    }
    syncGoalTab(v, tc, goal, gt.textContent ?? "", gpaBubble.textContent ?? "");
    if (animateStamp) {
      cancel(stampTimer);
      stampTimer = later(() => {
        retrigger(stamp, "home-go");
        retrigger(gpaOut, "home-shake");
        sfx.stamp();
      }, 240);
    } else {
      stamp.classList.add("home-go");
    }
  }

  on(targetRange, "input", () => calc(false));
  on(q("#add"), "click", () => { sfx.click(); addRow("Học phần mới", "B+", 3); calc(true); });
  on(q("#pasteSample"), "click", () => {
    sfx.tab();
    retrigger(scanBeam, "home-go");
    rowsEl.innerHTML = "";
    KMA_SAMPLE.forEach(([n, g, c], i) => {
      later(() => {
        addRow(n, g, c);
        if (i === KMA_SAMPLE.length - 1) calc(true);
      }, reduce ? 0 : i * 110);
    });
  });
  setGpaClip("lens");
  if (!reduce) later(tickGpaFox, GPA_CLIPS.lens.ms);
  rowsEl.innerHTML = "";
  addRow("Giải tích 1", "A", 3);
  addRow("Mật mã học ứng dụng", "B+", 3);
  addRow("Mạng máy tính", "A+", 2);
  calc(false);

  /* ==================== 5. PHÒNG NGÀY / ĐÊM ==================== */
  const curtain = $("curtain");
  const roomFoxies = qa("[data-room-foxy]");
  let roomPose = "code", roomFrame = 0;
  let roomInView = false;
  function paintRoomFoxy() {
    const pos = bgPos(ROOM_CLIPS[roomPose], roomFrame);
    roomFoxies.forEach((el) => (el.style.backgroundPosition = pos));
  }
  function applyRoomPose(pose: string) {
    roomPose = pose; roomFrame = 0;
    const c = ROOM_CLIPS[pose];
    roomFoxies.forEach((el) => {
      el.style.backgroundImage = `url("${c.file}")`;
      el.style.backgroundSize = `${c.cols * 100}% ${c.rows * 100}%`;
    });
    paintRoomFoxy();
  }
  function tickRoomFoxy() {
    if (reduce) return;
    if (roomInView && !document.hidden) {
      roomFrame = (roomFrame + 1) % ROOM_CLIPS[roomPose].frames;
      paintRoomFoxy();
    }
    later(tickRoomFoxy, ROOM_CLIPS[roomPose].ms);
  }
  applyRoomPose("code");
  if (!reduce) later(tickRoomFoxy, ROOM_CLIPS.code.ms);

  const pills = qa(".home-pose-pills .home-pill");
  pills.forEach((btn) => on(btn, "click", () => {
    sfx.tab();
    pills.forEach((p) => p.setAttribute("aria-pressed", String(p === btn)));
    applyRoomPose(btn.dataset.pose ?? "code");
  }));

  let draggingCurtain = false;
  function setSplit(clientX: number) {
    const r = curtain.getBoundingClientRect();
    const pct = Math.min(92, Math.max(8, ((clientX - r.left) / r.width) * 100));
    curtain.style.setProperty("--split", pct.toFixed(1) + "%");
  }
  on<PointerEvent>(curtain, "pointerdown", (e) => {
    draggingCurtain = true; curtain.setPointerCapture(e.pointerId); setSplit(e.clientX); sfx.click();
  });
  on<PointerEvent>(curtain, "pointermove", (e) => { if (draggingCurtain) setSplit(e.clientX); });
  on(curtain, "pointerup", () => { draggingCurtain = false; });

  /* ==================== 6. LỊCH + TRAVELER ==================== */
  const schedBoard = $("schedBoard");
  const travelSprite = $("travelSprite");
  function renderShift(key: string) {
    const data = SHIFTS[key];
    travelSprite.className = "home-travel-sprite home-" + data.pose;
    schedBoard.innerHTML = data.rows.map(([time, title, tag, cls], i) => `
    <div class="home-board-row home-flip" style="animation-delay:${i * 55}ms">
      <div><small>${time}</small><b>${title}</b></div>
      <span class="home-chip home-${cls}">${tag}</span>
    </div>`).join("");
  }
  renderShift("sang");
  const shiftBtns = qa(".home-shift-tabs button");
  shiftBtns.forEach((b) => on(b, "click", () => {
    sfx.tab();
    shiftBtns.forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    renderShift(b.dataset.shift ?? "sang");
  }));
  on(q("#travelBtn"), "click", () => {
    sfx.snap();
    travelSprite.className = "home-travel-sprite home-flag";
    later(() => {
      const active = shiftBtns.find((x) => x.getAttribute("aria-selected") === "true")?.dataset.shift ?? "sang";
      travelSprite.className = "home-travel-sprite home-" + SHIFTS[active].pose;
    }, 1800);
  });

  /* ==================== 7. XẤP TÀI LIỆU + THỦ THƯ ==================== */
  const libSprite = $("libSprite");
  const libTag = $("libTag");
  const pickedCaption = $("pickedCaption");
  let libBusy = false;
  const paintLib = (idx: number) => { libSprite.style.backgroundPosition = `${(idx % 5) * 25}% ${Math.floor(idx / 5) * 50}%`; };
  function playLibSeq(from: number, to: number, showStamp = false) {
    if (reduce || libBusy) return;
    libBusy = true;
    let f = from;
    const run = () => {
      paintLib(f);
      if (showStamp && f === from + 2) { sfx.stamp(); retrigger(libTag, "home-show"); }
      if (f < to) { f++; later(run, 155); }
      else later(() => { paintLib(0); libBusy = false; }, 220);
    };
    run();
  }
  if (!reduce) {
    intervals.add(window.setInterval(() => {
      if (!libBusy && !document.hidden) {
        paintLib(1 + Math.floor(Math.random() * 3));
        later(() => { if (!libBusy) paintLib(0); }, 340);
      }
    }, 4200));
  }
  on(q("#libBtn"), "click", () => { sfx.click(); playLibSeq(10, 14, false); });

  const docSheets = qa(".home-doc-sheet");
  function selectDoc(targetIdx: number) {
    docSheets.forEach((s, i) => {
      s.classList.toggle("home-picked", i === targetIdx);
      s.classList.toggle("home-below-picked", i > targetIdx);
    });
  }
  selectDoc(3);
  docSheets.forEach((sheet, idx) => {
    const pick = () => {
      selectDoc(idx);
      pickedCaption.textContent = "Đang xem: " + (sheet.querySelector("strong")?.textContent ?? "");
      playLibSeq(5, 9, true);
    };
    on(sheet, "click", pick);
    on<KeyboardEvent>(sheet, "keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
  });

  /* ==================== 8. MINI-CTF ==================== */
  const ctfInput = $("ctfInput") as HTMLInputElement;
  const ctfStatus = $("ctfStatus");
  const badgeSlot = $("badgeSlot");
  function burstPixels(rect: { left: number; top: number; width: number; height: number }) {
    if (reduce) return;
    const colors = ["#ffd979", "#8b0d26", "#c7ed9f", "#c7ecfa", "#eba7a4", "#291d19"];
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    for (let i = 0; i < 24; i++) {
      const b = document.createElement("span");
      b.className = "home-px-bit";
      b.style.left = cx + "px"; b.style.top = cy + "px";
      b.style.background = colors[i % colors.length];
      root.appendChild(b); // trong .home-root để thấy biến màu của Home
      const ang = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.4;
      const dist = 55 + Math.random() * 130;
      requestAnimationFrame(() => {
        b.style.transform = `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist}px) rotate(${(Math.random() - 0.5) * 420}deg) scale(.2)`;
        b.style.opacity = "0";
      });
      later(() => b.remove(), 800);
    }
  }
  on(q("#ctfHintBtn"), "click", () => {
    sfx.click();
    ctfStatus.style.color = "#ffd979";
    ctfStatus.textContent = "> gợi ý: tên viết tắt 3 chữ của Học viện Kỹ thuật Mật mã!";
    ctfInput.focus();
  });
  on(q("#ctfForm"), "submit", (e) => {
    e.preventDefault();
    const ans = ctfInput.value.trim().toUpperCase();
    if (ans === "KMA") {
      sfx.win();
      ctfStatus.style.color = "#c7ed9f";
      ctfStatus.textContent = "> decrypt(NPD, -3) = KMA [OK] · MỞ KHÓA THÀNH CÔNG!";
      badgeSlot.classList.add("home-unlocked");
      $("badgeTitle").textContent = "✦ MẬT MÃ GIA TẬP SỰ ✦";
      $("badgeDesc").textContent = "Đã giải mã thành công! Sẵn sàng vào Battleground.";
      burstPixels(badgeSlot.getBoundingClientRect());
    } else {
      sfx.stamp();
      ctfStatus.style.color = "#eba7a4";
      ctfStatus.textContent = `> "${ans || "..."}" chưa đúng — thử dịch ngược mỗi chữ 3 bậc trong bảng chữ cái!`;
    }
  });

  /* ==================== 9. K-M-A ==================== */
  let kmaBuf = "", cipherTimer = 0;
  const hk = [$("hk0"), $("hk1"), $("hk2")];
  const cipherToast = $("cipherToast");
  const cipherOut = $("cipherOut");
  function triggerKmaCipher() {
    sfx.win();
    root.classList.toggle("home-cipher");
    const active = root.classList.contains("home-cipher");
    cipherToast.classList.add("home-open");
    const lines = [
      "> input: K M A",
      "> hex:   0x4B 0x4D 0x41",
      active ? "> mode:  BLUEPRINT CIPHER [ON]" : "> mode:  PAPER CREAM [RESTORED]",
      "> status: KMA OVERALL READY ✓",
    ];
    cipherOut.textContent = "";
    let i = 0;
    cancel(cipherTimer);
    const typeLine = () => {
      if (i < lines.length) {
        cipherOut.textContent += (i ? "\n" : "") + lines[i++];
        cipherTimer = later(typeLine, reduce ? 0 : 140);
      } else {
        cipherTimer = later(() => cipherToast.classList.remove("home-open"), 3400);
      }
    };
    typeLine();
  }
  hk.forEach((k) => on(k, "click", () => {
    sfx.click();
    hk.forEach((x) => x.classList.add("home-lit"));
    later(() => hk.forEach((x) => x.classList.remove("home-lit")), 700);
    triggerKmaCipher();
  }));
  on<KeyboardEvent>(window, "keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName ?? "")) return;
    if (e.key.length !== 1) return;
    kmaBuf = (kmaBuf + e.key.toUpperCase()).slice(-3);
    let m = 0;
    for (let i = 1; i <= kmaBuf.length; i++) if ("KMA".startsWith(kmaBuf.slice(-i))) m = i;
    hk.forEach((el, idx) => el.classList.toggle("home-lit", m > idx));
    if (kmaBuf === "KMA") {
      kmaBuf = "";
      later(() => hk.forEach((el) => el.classList.remove("home-lit")), 900);
      triggerKmaCipher();
    }
  });

  /* ==================== 11. RAIL + nhãn mục (đo 1 lần, không đọc layout khi cuộn) ==================== */
  const railFill = $("railFill"), railFox = $("railFox"), railLabel = $("railLabel");
  let railSections: { top: number; label: string }[] = [];
  let docMax = 1, scrollStopTimer = 0, scrollQueued = false;
  function measureRail() {
    docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    railSections = RAIL_SECTIONS.map(([id, label]) => ({ top: docTop(document.getElementById(id)), label }));
  }
  function onScroll() {
    scrollQueued = false;
    if (disposed) return;
    updateGate();
    updateReveal();
    const y = window.scrollY;
    const pct = Math.min(100, Math.max(0, (y / docMax) * 100));
    railFill.style.width = pct.toFixed(1) + "%";
    railFox.style.left = pct.toFixed(1) + "%";
    railFox.classList.add("home-moving");
    cancel(scrollStopTimer);
    scrollStopTimer = later(() => railFox.classList.remove("home-moving"), 180);
    let label = railSections[0].label;
    for (const s of railSections) if (s.top - y <= window.innerHeight * 0.45) label = s.label;
    railLabel.textContent = `${String(Math.round(pct)).padStart(2, "0")}% · ${label}`;
  }

  /* ==================== 12. TẠM DỪNG ANIMATION KHI NGOÀI MÀN HÌNH ==================== */
  const tapeEl = root.querySelector<HTMLElement>(".home-tape");
  const scrollCueEl = root.querySelector<HTMLElement>(".home-scroll-cue");
  const travelSpriteEl = $("travelSprite");
  const gpaSecEl = document.getElementById("hoctap");
  const roomSecEl = document.getElementById("khonggian");
  const lichSecEl = document.getElementById("lich");
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const visible = entry.isIntersecting;
      if (entry.target === tapeEl) tapeEl.classList.toggle("home-is-paused", !visible);
      else if (entry.target === scrollCueEl) scrollCueEl.classList.toggle("home-is-paused", !visible);
      else if (entry.target === lichSecEl && travelSpriteEl) travelSpriteEl.classList.toggle("home-is-paused", !visible);
      else if (entry.target === gpaSecEl) gpaInView = visible;
      else if (entry.target === roomSecEl) roomInView = visible;
    }
  }, { threshold: 0.05 });
  [tapeEl, scrollCueEl, lichSecEl, gpaSecEl, roomSecEl].forEach((el) => { if (el) io.observe(el); });

  /* ==================== khởi động ==================== */
  const measureAll = () => { measureGate(); measureReveal(); measureRail(); lockStudyHeight(); };
  measureAll();
  if (!gateOff()) { cur = tgt = openCurve(rawAt(window.scrollY)); applyGate(cur); }
  for (const it of rvItems) { it.cur = it.tgt = rvTarget(it); rvApply(it); }
  on(window, "resize", () => { measureAll(); updateGate(); updateReveal(); });
  on(window, "load", () => { measureAll(); updateReveal(); });
  if (document.fonts) document.fonts.ready.then(() => { if (!disposed) { measureAll(); updateReveal(); } });
  // nội dung đổi cao (thêm môn GPA, ảnh tải xong) thì đo lại vị trí; không đụng cổng
  const ro = new ResizeObserver(() => { measureAll(); updateReveal(); });
  ro.observe(root);
  on(window, "scroll", () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(onScroll);
  }, { passive: true });
  onScroll();

  return () => {
    disposed = true;
    ac.abort();
    ro.disconnect();
    io.disconnect();
    cancelAnimationFrame(gRaf);
    timeouts.forEach(clearTimeout);
    intervals.forEach(clearInterval);
    audioCtx?.close().catch(() => {});
    root.classList.remove("home-cipher");
    root.querySelectorAll(".home-px-bit").forEach((n) => n.remove());
  };
}
