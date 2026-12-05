"use client";

import { useEffect, useRef } from "react";
import { applyTheme, THEME_KEY } from "./ThemeToggle";

const WIDTH = 1040;
const HEIGHT = 440;
const FOX = { x: 525, y: 144, scale: 0.62 };
const TYPE_SLOW = 1.6;
const COFFEE_SLOW = 1.5;
const CLIPS = {
  code: { file: "sheet-code.webp", columns: 4, frames: 12, ms: 125 },
  coffee: { file: "sheet-coffee-full.webp", columns: 4, frames: 12, ms: 160 },
  sleep: { file: "sheet-sleep.webp", columns: 4, frames: 12, ms: 250 },
  react: { file: "sheet-react.webp", columns: 4, frames: 8, ms: 125 },
  "sleep-in": { file: "sheet-sleep-in.webp", columns: 3, frames: 6, ms: 160 },
} as const;
// Nháy mắt nhanh, giữ chữ V (khung 4-5) lâu để kịp đọc.
const REACT_MS = [130, 130, 140, 150, 320, 320, 160, 140];
const REACT_TOTAL_MS = REACT_MS.reduce((sum, ms) => sum + ms, 0);
function reactFrameAt(time: number) {
  let acc = 0;
  for (let i = 0; i < REACT_MS.length; i++) {
    acc += REACT_MS[i];
    if (time < acc) return i;
  }
  return REACT_MS.length - 1;
}
type SeqClip = "coffee";
const COFFEE_SEQ = ([
  { frame: 0, ms: 120, cupOnDesk: true },
  { frame: 1, ms: 160, cupOnDesk: true },
  { frame: 2, ms: 140, cupOnDesk: false },
  { frame: 3, ms: 140, cupOnDesk: false },
  { frame: 4, ms: 160, cupOnDesk: false },
  { frame: 5, ms: 360, cupOnDesk: false },
  { frame: 6, ms: 360, cupOnDesk: false },
  { frame: 7, ms: 200, cupOnDesk: false },
  { frame: 8, ms: 130, cupOnDesk: false },
  { frame: 9, ms: 150, cupOnDesk: false },
  { frame: 10, ms: 160, cupOnDesk: true },
  { frame: 11, ms: 150, cupOnDesk: true },
] as { clip?: SeqClip; frame: number; ms: number; cupOnDesk: boolean }[]).map((step) => ({ clip: "coffee" as SeqClip, ...step, ms: Math.round(step.ms * COFFEE_SLOW / 10) * 10 }));
const COFFEE_TOTAL_MS = COFFEE_SEQ.reduce((sum, step) => sum + step.ms, 0);

function coffeeStepAt(time: number) {
  let acc = 0;
  for (const step of COFFEE_SEQ) {
    acc += step.ms;
    if (time < acc) return step;
  }
  return COFFEE_SEQ[COFFEE_SEQ.length - 1];
}
type Clip = keyof typeof CLIPS;
type Pose = Clip | "wake";
interface Star { x: number; y: number; size: number; rate: number; phase: number }
interface Beat { frame: number; ms: number; typing: boolean; pause: boolean }
interface Room {
  skyMask?: HTMLCanvasElement;
  clouds?: HTMLCanvasElement;
  glow?: HTMLCanvasElement;
  stars: Star[];
  back: HTMLCanvasElement;
  backNoCup?: HTMLCanvasElement;
  mask: HTMLCanvasElement;
  screen: HTMLCanvasElement;
  pixels: HTMLCanvasElement;
  x: number;
  y: number;
}

const CODE = [
  'const student = "KMA";',
  "async function learn() {",
  '  await read("chapter");',
  "  practice();",
  "  return progress + 1;",
  "}",
  "learn();",
  "// save & take a break",
];
// The monitor has its own fixed phosphor palette in both room illustrations.
const CODE_COLORS = ["#ffd979", "#fff0d8", "#8ed69a", "#f18da1"];

// Window glass rectangle (1040-space) shared by both room images.
const WIN = { x: 437, y: 30, w: 302, h: 207 };
const CLOUD = ["....XXX.....", "..XXXXXXX...", ".XXXXXXXXXX.", "XXXXXXXXXXXX"];
const CLOUD_UNIT = 4;
const CLOUD_W = CLOUD[0].length * CLOUD_UNIT;
const CLOUDS = [{ y: 22, x0: 20, speed: 0.004 }, { y: 104, x0: 190, speed: 0.0032 }];
const Z_GLYPH = ["XXXXX", "...X.", "..X..", ".X...", "XXXXX"];
const Z_UNITS = [2, 3, 4];
const STEAM_X = 384;

const rest = (ms: number, pause: boolean): Beat => ({ frame: 0, ms, typing: false, pause });

/**
 * Typing rhythm: 2 short bursts followed by 1 long burst (2x-3x duration, repeating typing poses)
 * with a slightly longer thinking/rest pause after the long burst.
 */
function planCycle(rand: () => number, tail: { up: boolean }, rhythm: { count: number }): Beat[] {
  const beats: Beat[] = [];
  const isLong = rhythm.count % 3 === 2;
  rhythm.count++;
  let left = rand() < 0.5;
  const taps = isLong ? 18 + Math.floor(rand() * 9) : 6 + Math.floor(rand() * 4);
  for (let i = 0; i < taps; i++) {
    if (rand() < 0.3) beats.push({ frame: left ? 5 : 6, ms: 60 * TYPE_SLOW, typing: true, pause: false });
    else {
      beats.push({ frame: left ? 1 : 3, ms: 90 * TYPE_SLOW, typing: true, pause: false });
      beats.push({ frame: left ? 2 : 4, ms: 70 * TYPE_SLOW, typing: true, pause: false });
    }
    left = !left;
  }
  const idles = isLong ? (rand() < 0.5 ? 2 : 3) : (rand() < 0.5 ? 1 : 2);
  const pauseTotal = (isLong ? 2400 + rand() * 1400 : 1300 + rand() * 900) * 1.3;
  const part = pauseTotal / (idles + 1);
  let thought = false;
  for (let i = 0; i < idles; i++) {
    beats.push(rest(part, true));
    let frame = 7;
    if (isLong && i === 0 && !thought) {
      frame = 11; // suy nghĩ lâu hơn sau nhịp gõ dài
      thought = true;
    } else {
      const pick = Math.floor(rand() * 4);
      if (pick === 1) frame = 8;
      else if (pick === 2) {
        frame = tail.up ? 10 : 9;
        tail.up = !tail.up;
      } else if (pick === 3 && !thought) {
        frame = 11;
        thought = true;
      }
    }
    beats.push({ frame, ms: ((frame === 11 ? 450 : 250) + rand() * 250) * 1.3, typing: false, pause: true });
  }
  beats.push(rest(part, true));
  return beats;
}

function cutScreenChroma(image: HTMLImageElement): HTMLCanvasElement | null {
  const canvas = surface(WIDTH, HEIGHT);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (pixels.data[i] > 210 && pixels.data[i + 1] < 65 && pixels.data[i + 2] > 210) {
      pixels.data[i + 3] = 0;
    }
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Keep the original skewed screen edges, including any anti-aliased pixels. */
function prepareRoom(image: HTMLImageElement, night: boolean): Room | null {
  const back = surface(WIDTH, HEIGHT);
  const context = back.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, WIDTH, HEIGHT);
  let minX = WIDTH, minY = HEIGHT, maxX = -1, maxY = -1;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const i = (y * WIDTH + x) * 4;
      if (pixels.data[i] > 210 && pixels.data[i + 1] < 65 && pixels.data[i + 2] > 210) {
        pixels.data[i + 3] = 0;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < minX) return null;
  context.putImageData(pixels, 0, 0);
  const data = pixels.data;
  const sky = new Uint8Array(WIN.w * WIN.h);
  for (let y = 0; y < WIN.h; y++) {
    for (let x = 0; x < WIN.w; x++) {
      const i = ((y + WIN.y) * WIDTH + x + WIN.x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      sky[y * WIN.w + x] = night ? (b >= 40 && b <= 90 && r <= 30 && b > r + 20 ? 1 : 0) : b > 225 && r < 140 && g > 140 ? 1 : 0;
    }
  }
  const stars: Star[] = [];
  let skyMask: HTMLCanvasElement | undefined;
  let clouds: HTMLCanvasElement | undefined;
  let glow: HTMLCanvasElement | undefined;
  if (night) {
    let seed = 20240607;
    const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const clear = (x: number, y: number) => {
      for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) if (!sky[(y + dy) * WIN.w + x + dx]) return false;
      return true;
    };
    for (let attempt = 0; attempt < 3000 && stars.length < 15; attempt++) {
      const x = 2 + Math.floor(next() * (WIN.w - 5)), y = 2 + Math.floor(next() * 110); // above the tree line
      if (!clear(x, y) || stars.some((s) => Math.abs(s.x - x) < 16 && Math.abs(s.y - y) < 16)) continue;
      stars.push({ x: x + WIN.x, y: y + WIN.y, size: next() < 0.4 ? 2 : 1, rate: 0.0008 + next() * 0.0022, phase: next() * 6.28 });
    }
    glow = surface(WIDTH, HEIGHT);
    const glowContext = glow.getContext("2d");
    if (glowContext) {
      const glowPixels = glowContext.createImageData(WIDTH, HEIGHT);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 190 && data[i + 1] > 110 && data[i + 2] < 110) glowPixels.data[i + 3] = 255;
      }
      glowContext.putImageData(glowPixels, 0, 0);
    }
  } else {
    skyMask = surface(WIN.w, WIN.h);
    clouds = surface(WIN.w, WIN.h);
    const skyContext = skyMask.getContext("2d");
    if (skyContext) {
      const skyPixels = skyContext.createImageData(WIN.w, WIN.h);
      for (let i = 0; i < sky.length; i++) if (sky[i]) skyPixels.data[i * 4 + 3] = 255;
      skyContext.putImageData(skyPixels, 0, 0);
    }
  }
  const width = maxX - minX + 1, height = maxY - minY + 1;
  const mask = surface(width, height);
  const maskContext = mask.getContext("2d");
  if (!maskContext) return null;
  const maskPixels = maskContext.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      maskPixels.data[i + 3] = 255 - pixels.data[((y + minY) * WIDTH + x + minX) * 4 + 3];
    }
  }
  maskContext.putImageData(maskPixels, 0, 0);
  return { skyMask, clouds, glow, stars, back, mask, screen: surface(width, height), pixels: surface(Math.ceil(width / 2), Math.ceil(height / 2)), x: minX, y: minY };
}

function drawCode(room: Room, typingTime: number, blinkTime: number) {
  const context = room.pixels.getContext("2d");
  const screen = room.screen.getContext("2d");
  if (!context || !screen) return;
  const width = room.pixels.width, height = room.pixels.height;
  context.fillStyle = "#101827";
  context.fillRect(0, 0, width, height);
  context.font = "6px monospace";
  context.textBaseline = "top";
  const cycle = CODE.reduce((sum, line) => sum + line.length + 8, 0);
  let characters = Math.floor(typingTime / (85 * TYPE_SLOW)) % cycle;
  let currentLine = 0;
  while (characters >= CODE[currentLine].length + 8) {
    characters -= CODE[currentLine].length + 8;
    currentLine++;
  }
  const visibleLines = Math.max(1, Math.floor((height - 10) / 9));
  const firstLine = Math.max(0, currentLine - visibleLines + 1);
  for (let line = firstLine; line <= currentLine; line++) {
    const text = line === currentLine ? CODE[line].slice(0, characters) : CODE[line];
    context.fillStyle = CODE_COLORS[line % CODE_COLORS.length];
    context.fillText(text, 5, 6 + (line - firstLine) * 9);
    if (line === currentLine && Math.floor(blinkTime / 500) % 2 === 0) {
      context.fillStyle = CODE_COLORS[0];
      context.fillRect(5 + context.measureText(text).width, 6 + (line - firstLine) * 9, 2, 6);
    }
  }
  screen.clearRect(0, 0, room.screen.width, room.screen.height);
  screen.imageSmoothingEnabled = false;
  screen.drawImage(room.pixels, 0, 0, room.screen.width, room.screen.height);
  screen.globalCompositeOperation = "destination-in";
  screen.drawImage(room.mask, 0, 0);
  screen.globalCompositeOperation = "source-over";
}

function drawCloudShape(context: CanvasRenderingContext2D, x: number, y: number) {
  CLOUD.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "X") context.fillRect(x + c * CLOUD_UNIT, y + r * CLOUD_UNIT, CLOUD_UNIT, CLOUD_UNIT);
    }
  });
}

/** Clouds are drawn on a window-sized layer and clipped to the sky pixels so nothing leaks onto the frame. */
function drawClouds(context: CanvasRenderingContext2D, room: Room, time: number) {
  const layer = room.clouds?.getContext("2d");
  if (!layer || !room.clouds || !room.skyMask) return;
  layer.clearRect(0, 0, WIN.w, WIN.h);
  for (const cloud of CLOUDS) {
    const x = Math.round(((cloud.x0 + time * cloud.speed) % (WIN.w + CLOUD_W)) - CLOUD_W);
    layer.fillStyle = "#b9dcff";
    drawCloudShape(layer, x, cloud.y + 1);
    layer.fillStyle = "#ffffff";
    drawCloudShape(layer, x, cloud.y);
  }
  layer.globalCompositeOperation = "destination-in";
  layer.drawImage(room.skyMask, 0, 0);
  layer.globalCompositeOperation = "source-over";
  context.drawImage(room.clouds, WIN.x, WIN.y);
}

function drawStars(context: CanvasRenderingContext2D, room: Room, time: number) {
  context.fillStyle = "#fff6c8";
  for (const star of room.stars) {
    context.globalAlpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * star.rate + star.phase));
    context.fillRect(star.x, star.y, star.size, star.size);
  }
  context.globalAlpha = 1;
}

function drawSteam(context: CanvasRenderingContext2D, time: number) {
  context.fillStyle = "#fff3dc";
  for (let k = 0; k < 3; k++) {
    const phase = (time / 1800 + k / 3) % 1;
    const x = STEAM_X + (k - 1) * 6 + Math.round(Math.sin(phase * 6.28 + k * 2) * 1.5);
    context.globalAlpha = 0.7 * Math.sin(phase * Math.PI);
    context.fillRect(x, Math.round(302 - phase * 22), 2, k % 2 ? 2 : 3);
  }
  context.globalAlpha = 1;
}

function drawSleepZ(context: CanvasRenderingContext2D, time: number) {
  const base = Math.floor(time / 1400);
  context.fillStyle = "#ffe9a8";
  for (let m = base - 2; m <= base; m++) {
    if (m < 0) continue;
    const progress = (time - m * 1400) / 4200;
    const unit = Z_UNITS[m % 3];
    context.globalAlpha = Math.sin(progress * Math.PI);
    const x = Math.round(668 + progress * 40), y = Math.round(206 - progress * 50);
    Z_GLYPH.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) if (row[c] === "X") context.fillRect(x + c * unit, y + r * unit, unit, unit);
    });
  }
  context.globalAlpha = 1;
}

async function loadImage(file: string): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.decoding = "async";
  image.src = `/foxy-hero/${file}?v=cool3`; // đổi v khi vẽ lại ảnh (header cache 1 ngày)
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

export default function HeroScene() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reactRef = useRef<() => void>(() => {});
  const drinkRef = useRef<() => void>(() => {});

  useEffect(() => {
    const scene = sceneRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!scene || !canvas || !context) return;
    const rooms: Partial<Record<"light" | "dark", Room>> = {};
    const sheets: Partial<Record<Clip, HTMLImageElement>> = {};
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let dark = document.documentElement.dataset.theme === "dark";
    let reduced = motion.matches;
    let inView = false;
    let disposed = false;
    let loading = false;
    let raf = 0;
    let last = 0;
    let elapsed = 0;
    let screenTime = 0; // chỉ chạy khi Foxy thức: ngủ thì màn hình đứng yên
    let pose: Pose = dark ? "sleep" : "code";
    let poseTime = 0;
    let returnPose: Pose = pose;
    let returnTime = 0;
    const tail = { up: false };
    const rhythm = { count: 0 };
    let beats: Beat[] = [];
    let beatIndex = 0;
    let beatTime = 0;
    let nextCoffee = 18000 + Math.random() * 14000;
    let lastClick = -Infinity;
    let flickerAt = 4000 + Math.random() * 5000;

    function resetTyping(restMs = 400) {
      beats = [rest(restMs, false), ...planCycle(Math.random, tail, rhythm)];
      beatIndex = 0;
      beatTime = 0;
    }
    resetTyping();

    function draw() {
      if (disposed || !context) return;
      const room = rooms[dark ? "dark" : "light"] ?? rooms.light;
      if (!room) return;
      const time = reduced ? 1700 : screenTime;
      const ambientTime = reduced ? 0 : elapsed;
      drawCode(room, time, ambientTime);
      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.imageSmoothingEnabled = false;
      const currentPose = reduced ? (dark ? "sleep" : "code") : pose;
      const coffeeStep = currentPose === "coffee" ? coffeeStepAt(poseTime) : null;
      const cupOnDesk = coffeeStep ? coffeeStep.cupOnDesk : true;
      const backLayer = !cupOnDesk && room.backNoCup ? room.backNoCup : room.back;
      context.drawImage(room.screen, room.x, room.y);
      context.drawImage(backLayer, 0, 0);
      drawClouds(context, room, ambientTime);
      if (room.stars.length) drawStars(context, room, ambientTime);
      if (!reduced && cupOnDesk) drawSteam(context, elapsed);
      const dip = !reduced && !!room.glow && elapsed >= flickerAt && elapsed < flickerAt + 120;
      if (dip && room.glow) {
        context.globalAlpha = 0.1;
        context.drawImage(room.glow, 0, 0, WIDTH, 340, 0, 0, WIDTH, 340);
        context.globalAlpha = 1;
      }
      const clip: Clip = currentPose === "wake" ? "sleep-in" : currentPose;
      const drawClip = coffeeStep?.clip ?? clip;
      const definition = CLIPS[drawClip];
      const sheet = sheets[drawClip];
      if (sheet) {
        let frame = reduced ? 0 : Math.floor(poseTime / definition.ms);
        if (clip === "code") frame = reduced ? 0 : (beats[beatIndex]?.frame ?? 0) % definition.frames;
        else if (clip === "coffee") frame = reduced ? 0 : (coffeeStep?.frame ?? 0);
        else if (clip === "react") frame = reduced ? 0 : reactFrameAt(poseTime);
        else frame = clip === "sleep" ? frame % definition.frames : Math.min(frame, definition.frames - 1);
        if (currentPose === "wake") frame = definition.frames - 1 - frame;
        context.drawImage(sheet, (frame % definition.columns) * 480, Math.floor(frame / definition.columns) * 400,
          480, 400, FOX.x, FOX.y, 480 * FOX.scale, 400 * FOX.scale);
        // Restore the foreground desk so the waist cut always stays behind its edge.
        context.drawImage(backLayer, 0, 340, WIDTH, HEIGHT - 340, 0, 340, WIDTH, HEIGHT - 340);
      }
      if (dip && room.glow) {
        context.globalAlpha = 0.1;
        context.drawImage(room.glow, 0, 340, WIDTH, HEIGHT - 340, 0, 340, WIDTH, HEIGHT - 340);
        context.globalAlpha = 1;
      }
      if (!reduced && currentPose === "sleep") drawSleepZ(context, elapsed);
    }

    function advance(delta: number) {
      elapsed += delta;
      if (elapsed >= flickerAt + 120) flickerAt = elapsed + 4000 + Math.random() * 5000;
      if (pose === "react") screenTime += delta;
      if (pose === "code") {
        if (beats[beatIndex].typing) screenTime += delta;
        beatTime += delta;
        while (beatTime >= beats[beatIndex].ms) {
          beatTime -= beats[beatIndex].ms;
          if (++beatIndex >= beats.length) {
            beats = planCycle(Math.random, tail, rhythm);
            beatIndex = 0;
          }
        }
        const beat = beats[beatIndex];
        if (!dark && coffeeReady() && beat.pause && beat.frame === 0 && elapsed >= nextCoffee && elapsed - lastClick >= 8000) {
          pose = "coffee";
          poseTime = 0;
          return;
        }
      }
      const clip: Clip = pose === "wake" ? "sleep-in" : pose;
      if (!sheets[clip]) return;
      poseTime += delta;
      const definition = CLIPS[clip];
      const clipDuration = clip === "coffee" ? COFFEE_TOTAL_MS : clip === "react" ? REACT_TOTAL_MS : definition.frames * definition.ms;
      if (poseTime < clipDuration) return;
      if (pose === "react") {
        pose = returnPose;
        poseTime = returnTime;
        if (pose === "code") resetTyping();
      } else if (pose === "coffee") {
        pose = "code";
        poseTime = 0;
        nextCoffee = elapsed + 18000 + Math.random() * 14000;
        resetTyping(1000);
      } else if (pose === "sleep-in" || pose === "wake") {
        pose = dark ? "sleep" : "code";
        poseTime = 0;
        if (pose === "code") resetTyping();
      }
    }

    function frame(now: number) {
      raf = 0;
      if (disposed || reduced || !inView || document.hidden) return;
      if (!last) last = now;
      const delta = now - last;
      if (delta >= 1000 / 30) {
        last = now - (delta % (1000 / 30));
        advance(Math.min(delta, 100));
        draw();
      }
      raf = requestAnimationFrame(frame);
    }

    function refresh() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      if (disposed || !inView || document.hidden) return;
      draw();
      if (!reduced && (rooms.light || rooms.dark)) raf = requestAnimationFrame(frame);
    }

    function loadAssets() {
      if (loading) return;
      loading = true;
      // Chỉ tải room + sheet của theme hiện tại; phần còn lại tải lúc rảnh hoặc khi dùng.
      const theme = dark ? "dark" : "light";
      ensureRoom(theme);
      ensureClip(dark ? "sleep" : "code");
      idleTimer = window.setTimeout(() => {
        ensureNoCup(theme);
        ensureClip("react");
        ensureClip("sleep-in");
        if (!dark) ensureClip("coffee");
      }, 2500);
    }

    const requested = new Set<string>();
    let idleTimer = 0;
    function once(file: string, use: (image: HTMLImageElement) => void) {
      if (requested.has(file)) return;
      requested.add(file);
      void loadImage(file).then((image) => {
        if (disposed || !image) return;
        use(image);
        refresh();
      });
    }
    function coffeeReady() {
      return !!sheets.coffee;
    }
    function ensureClip(clip: Clip) {
      once(CLIPS[clip].file, (image) => { sheets[clip] = image; });
    }
    function ensureRoom(theme: "light" | "dark") {
      once(theme === "dark" ? "room-back-night.webp" : "room-back-day.webp", (image) => {
        const room = prepareRoom(image, theme === "dark");
        if (room) rooms[theme] = room;
      });
    }
    function ensureNoCup(theme: "light" | "dark") {
      once(theme === "dark" ? "room-back-night-no-cup.webp" : "room-back-day-no-cup.webp", (image) => {
        const room = rooms[theme];
        if (room) room.backNoCup = cutScreenChroma(image) ?? undefined;
      });
    }

    const onTheme = () => {
      const nextDark = document.documentElement.dataset.theme === "dark";
      if (nextDark === dark) return;
      dark = nextDark;
      const theme = dark ? "dark" : "light";
      ensureRoom(theme);
      ensureNoCup(theme);
      ensureClip("sleep-in");
      ensureClip(dark ? "sleep" : "code");
      const transition: Pose = dark ? "sleep-in" : "wake";
      if (pose === "react") {
        returnPose = transition;
        returnTime = 0;
      } else {
        pose = transition;
        poseTime = 0;
      }
      refresh();
    };
    reactRef.current = () => {
      if (reduced) return;
      ensureClip("react");
      lastClick = elapsed;
      if (pose === "coffee") {
        pose = "code";
        resetTyping();
      }
      if (pose !== "react") {
        returnPose = pose;
        returnTime = poseTime;
      }
      pose = "react";
      poseTime = 0;
      refresh();
    };
    drinkRef.current = () => {
      if (reduced || dark) return;
      ensureNoCup("light");
      ensureClip("coffee");
      if (!coffeeReady() || pose !== "code") return;
      pose = "coffee";
      poseTime = 0;
      refresh();
    };
    const onMotion = () => {
      reduced = motion.matches;
      pose = dark ? "sleep" : "code";
      poseTime = 0;
      resetTyping();
      refresh();
    };
    const themeObserver = new MutationObserver(onTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) loadAssets();
      refresh();
    });
    observer.observe(scene);
    document.addEventListener("visibilitychange", refresh);
    motion.addEventListener("change", onMotion);

    return () => {
      disposed = true;
      clearTimeout(idleTimer);
      cancelAnimationFrame(raf);
      observer.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      motion.removeEventListener("change", onMotion);
      reactRef.current = () => {};
      drinkRef.current = () => {};
    };
  }, []);

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // A blocked storage provider must not prevent changing this session's theme.
    }
    applyTheme(next);
  }

  return (
    <div ref={sceneRef} className="ov-room-scene">
      <canvas ref={canvasRef} className="ov-room-canvas" width={WIDTH} height={HEIGHT} aria-hidden="true" />
      <button
        type="button"
        className="ov-room-hotspot ov-room-hotspot--lamp"
        aria-label="Đổi giao diện sáng/tối"
        title="Đổi giao diện sáng/tối"
        onClick={toggleTheme}
      />
      <button
        type="button"
        className="ov-room-hotspot ov-room-hotspot--cup"
        aria-label="Mời Foxy uống cà phê"
        title="Mời Foxy uống cà phê"
        onClick={() => drinkRef.current()}
      />
      <button
        type="button"
        className="ov-room-hotspot ov-room-hotspot--fox"
        aria-label="Chạm vào Foxy"
        title="Chạm vào Foxy"
        onClick={() => reactRef.current()}
      />
    </div>
  );
}
