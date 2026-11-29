// Tiếng kiếm khi hover nút Đấu trường. Dùng Web Audio để phát tức thì, không trễ như <audio>.
const URL = "/sounds/sword.mp3";
const VOLUME = 0.12;
const KEY = "home-sfx-muted";

let ctx: AudioContext | null = null;
let buffer: Promise<AudioBuffer | null> | null = null;
let lastPlay = 0;
let mutedMemo: boolean | null = null; // giữ trạng thái khi localStorage bị chặn
const listeners = new Set<() => void>();

export function isMuted() {
  if (mutedMemo !== null) return mutedMemo;
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean) {
  mutedMemo = muted;
  try {
    localStorage.setItem(KEY, muted ? "1" : "0");
  } catch {}
  listeners.forEach((l) => l());
}

// Cho useSyncExternalStore
export function subscribeMuted(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function playSword(delayMs = 0) {
  // Trình duyệt chặn âm thanh khi người dùng chưa click/gõ phím trên trang
  if (isMuted() || !navigator.userActivation?.hasBeenActive) return;
  const now = performance.now();
  if (now - lastPlay < 300) return; // lướt chuột nhanh không bị dồn tiếng
  lastPlay = now;

  ctx ??= new AudioContext();
  const c = ctx;
  void c.resume();
  buffer ??= fetch(URL)
    .then((r) => r.arrayBuffer())
    .then((b) => c.decodeAudioData(b))
    .catch(() => null);

  void buffer.then((buf) => {
    if (!buf) return;
    const src = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = VOLUME;
    src.buffer = buf;
    src.connect(g).connect(c.destination);
    // Nếu file tải chậm hơn delay thì phát ngay
    src.start(c.currentTime + Math.max(0, delayMs - (performance.now() - now)) / 1000);
  });
}

function getAudioCtx(): AudioContext | null {
  if (isMuted() || !navigator.userActivation?.hasBeenActive) return null;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  return ctx;
}

/** Tiếng chốt mật mã nhích nhẹ theo từng ký tự "KMA OVERALL" */
export function playKeyTick(step: number) {
  const c = getAudioCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(520 + step * 26, t);
  osc.frequency.exponentialRampToValueAtTime(240, t + 0.045);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.032, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);

  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.055);
}

/** Tiếng tách mở khóa cơ học + hợp âm vàng ấm khi mở khóa KMA */
export function playUnlockChime() {
  const c = getAudioCtx();
  if (!c) return;
  const t = c.currentTime;

  // 1. Tiếng chốt bật mở
  const clickOsc = c.createOscillator();
  const clickGain = c.createGain();
  clickOsc.type = "sine";
  clickOsc.frequency.setValueAtTime(980, t);
  clickOsc.frequency.exponentialRampToValueAtTime(320, t + 0.07);
  clickGain.gain.setValueAtTime(0.0001, t);
  clickGain.gain.linearRampToValueAtTime(0.06, t + 0.008);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  clickOsc.connect(clickGain).connect(c.destination);
  clickOsc.start(t);
  clickOsc.stop(t + 0.09);

  // 2. Hợp âm mở cổng dịu (E5 + B5)
  [659.25, 987.77].forEach((freq, i) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    const start = t + 0.04 + i * 0.055;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.036, start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
    osc.connect(gain).connect(c.destination);
    osc.start(start);
    osc.stop(start + 0.75);
  });
}

/** Tiếng gió trầm rất nhẹ khi 2 cánh cửa tách mở */
export function playDoorWhoosh() {
  const c = getAudioCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(58, t + 0.55);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.04, t + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.65);
}
