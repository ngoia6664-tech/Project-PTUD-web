"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  Newspaper,
  Swords,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import AuthLegalModals, { type AuthModalKind } from "@/components/auth/AuthLegalModals";
import GoogleGlyph from "@/components/auth/GoogleGlyph";
import { ApiError, apiFetch, setAuthToken } from "@/lib/api";
import "./auth.css";
import "./auth-portal.css";
import "./auth-responsive.css";

interface AuthPortalProps {
  initialMode: "login" | "register";
}

interface LoginResponse {
  token: string;
  message?: string;
}

interface RegisterResponse {
  message?: string;
  ok?: boolean;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAJOR_OPTIONS = ["CNTT", "ATTT", "DTVT"] as const;
const RAIN_CHARS = "KMA01✦#*§∆Ω∑";

const ORBIT_ITEMS = [
  {
    label: "Học tập",
    tip: "Tính GPA & theo dõi tiến độ học tập",
    title: "Học tập • Quản lý GPA",
    desc: "Dán bảng điểm KMA để tính GPA tích lũy, theo dõi tiến độ tín chỉ và mục tiêu học kỳ.",
    Icon: GraduationCap,
  },
  {
    label: "Thư viện",
    tip: "Tài liệu, giáo trình & đề thi KMA",
    title: "Thư viện • Kho tài liệu KMA",
    desc: "Tổng hợp giáo trình, slide bài giảng và ngân hàng đề thi các môn chuyên ngành.",
    Icon: BookOpen,
  },
  {
    label: "Đấu trường",
    tip: "Thử thách CTF & bảng xếp hạng",
    title: "Đấu trường • Thử thách CTF",
    desc: "Luyện tập bảo mật, giải bài tập mật mã và leo bảng xếp hạng cùng sinh viên Học viện.",
    Icon: Swords,
  },
  {
    label: "Tin tức",
    tip: "Thông báo & tin tức Học viện",
    title: "Tin tức • Cập nhật Học viện",
    desc: "Thông báo đào tạo, học bổng, lịch thi và sự kiện mới nhất đồng bộ trực tiếp.",
    Icon: Newspaper,
  },
  {
    label: "Cộng đồng",
    tip: "Kết nối & trao đổi sinh viên KMA",
    title: "Cộng đồng • Kết nối sinh viên",
    desc: "Hỏi đáp môn học, chia sẻ kinh nghiệm thực tập và tìm đồng đội làm đồ án.",
    Icon: Users,
  },
] as const;

type PwLevel = "" | "weak" | "medium" | "strong";

function evaluatePassword(pw: string): { level: PwLevel; text: string } {
  if (!pw) return { level: "", text: "" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) {
    return { level: "weak", text: "Mật khẩu yếu • Nên dùng tối thiểu 8 ký tự" };
  }
  if (score <= 2) {
    return { level: "medium", text: "Mật khẩu trung bình • Thêm chữ hoa & ký tự đặc biệt" };
  }
  return { level: "strong", text: "✦ Chuẩn Mật mã KMA • Bảo mật tối đa!" };
}

export default function AuthPortal({ initialMode }: AuthPortalProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [activeModal, setActiveModal] = useState<AuthModalKind>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [remember, setRemember] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [loginFeedback, setLoginFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [submittingLogin, setSubmittingLogin] = useState(false);

  // Unlock animation state
  const [chargePct, setChargePct] = useState(0);
  const [unlockPhase, setUnlockPhase] = useState<"idle" | "charging" | "unlocked">("idle");
  const [showBloom, setShowBloom] = useState(false);

  // Register 2-step state
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [stepAnimDir, setStepAnimDir] = useState<"right" | "left">("right");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [showRegPass, setShowRegPass] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regFullName, setRegFullName] = useState("");
  const [regStudentCode, setRegStudentCode] = useState("");
  const [regClassName, setRegClassName] = useState("");
  const [regMajor, setRegMajor] = useState<string>("CNTT");
  const [majorOpen, setMajorOpen] = useState(false);
  const [regAdmissionYear, setRegAdmissionYear] = useState("");
  const [agreed, setAgreed] = useState(true);
  const [regFeedback, setRegFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [submittingReg, setSubmittingReg] = useState(false);

  // Visual interactive state
  const [shaking, setShaking] = useState(false);
  const [passFocused, setPassFocused] = useState(false);
  const [shieldTapped, setShieldTapped] = useState(false);
  const [overdrive, setOverdrive] = useState(false);
  const [kmaMatched, setKmaMatched] = useState(0);
  const [peekInfo, setPeekInfo] = useState<{ title: string; desc: string } | null>(null);

  // DOM & animation refs
  const stageRef = useRef<HTMLDivElement>(null);
  const visualRef = useRef<HTMLElement>(null);
  const cipherRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const seamPulseRef = useRef<SVGPathElement>(null);
  const shockARef = useRef<HTMLDivElement>(null);
  const shockBRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const majorBoxRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundEnabledRef = useRef(true);
  const isActiveRef = useRef(true);
  const unlockPhaseRef = useRef<"idle" | "charging" | "unlocked">("idle");
  const dialDegRef = useRef(0);
  const lastPwLevelRef = useRef<PwLevel>("");
  const shieldClicksRef = useRef<number[]>([]);
  const peekTimerRef = useRef<number | null>(null);
  const overdriveTimerRef = useRef<number | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  const orbitRef = useRef({
    angle: -Math.PI / 2,
    speed: 0.3,
    targetSpeed: 0.3,
    radiusFactor: 1,
    targetRadius: 1,
    cardScale: 1,
    targetScale: 1,
    cardOpacity: 1,
    targetOpacity: 1,
    charge: 0,
    hoverSlowdown: false,
    isDragging: false,
    lastDragAngle: 0,
    lastDragTime: 0,
    dragVelocity: 0,
  });

  const rainActiveUntilRef = useRef(0);
  const sparksRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; life: number; size: number }>>([]);

  const pwEval = mode === "register" ? evaluatePassword(regPassword) : { level: "" as PwLevel, text: "" };
  const anyPassRevealed = (mode === "login" && showLoginPass) || (mode === "register" && (showRegPass || showRegConfirm));

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    unlockPhaseRef.current = unlockPhase;
  }, [unlockPhase]);

  // Đồng bộ biến CSS --mode-shift theo mode và nút Back/Forward của trình duyệt
  useEffect(() => {
    stageRef.current?.style.setProperty("--mode-shift", mode === "login" ? "0" : "1");
  }, [mode]);

  useEffect(() => {
    const onPopState = () => {
      const next: "login" | "register" = window.location.pathname === "/register" ? "register" : "login";
      setMode(next);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const playTick = useCallback((freq = 540, dur = 0.032, vol = 0.032) => {
    if (!soundEnabledRef.current) return;
    try {
      if (!audioCtxRef.current) {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtor) audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // ignore audio errors
    }
  }, []);

  const playUnlockChime = useCallback(() => {
    if (!soundEnabledRef.current) return;
    try {
      if (!audioCtxRef.current) {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtor) audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = ctx.currentTime + idx * 0.065;
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.05, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch {
      // ignore audio errors
    }
  }, []);

  const fireShockwave = useCallback((both: boolean) => {
    const a = shockARef.current;
    if (a) {
      a.classList.remove("is-firing");
      void a.offsetWidth;
      a.classList.add("is-firing");
    }
    if (both && shockBRef.current) {
      const b = shockBRef.current;
      b.classList.remove("is-firing");
      void b.offsetWidth;
      b.classList.add("is-firing");
    }
  }, []);

  const boostSeamPulse = useCallback(() => {
    const el = seamPulseRef.current;
    if (!el) return;
    el.classList.remove("is-boost");
    void el.getBoundingClientRect();
    el.classList.add("is-boost");
    window.setTimeout(() => el.classList.remove("is-boost"), 760);
  }, []);

  const spawnShieldSparks = useCallback((count = 28) => {
    const rect = visualRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const spd = 120 + Math.random() * 190;
      sparksRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        size: 1.6 + Math.random() * 1.8,
      });
    }
  }, []);

  const nudgeDial = useCallback((deg = 12) => {
    dialDegRef.current += deg;
    stageRef.current?.style.setProperty("--dial-deg", `${dialDegRef.current}deg`);
    playTick(480 + (dialDegRef.current % 120), 0.022, 0.018);
  }, [playTick]);

  const triggerShake = useCallback(() => {
    setShaking(false);
    window.requestAnimationFrame(() => setShaking(true));
    window.setTimeout(() => setShaking(false), 400);
  }, []);

  const showPeek = useCallback((title: string, desc: string, durationMs = 3600) => {
    setPeekInfo({ title, desc });
    if (peekTimerRef.current !== null) window.clearTimeout(peekTimerRef.current);
    peekTimerRef.current = window.setTimeout(() => setPeekInfo(null), durationMs);
  }, []);

  // Next.js 16 <Activity> reset guard (chống kẹt state khi đăng xuất quay lại /login)
  useEffect(() => {
    isActiveRef.current = true;
    const resetAll = () => {
      setLoginPassword("");
      setShowLoginPass(false);
      setCapsLockOn(false);
      setLoginFeedback(null);
      setSubmittingLogin(false);
      setUnlockPhase("idle");
      setChargePct(0);
      setShowBloom(false);
      const o = orbitRef.current;
      o.charge = 0;
      o.targetSpeed = 0.3;
      o.targetRadius = 1;
      o.targetScale = 1;
      o.targetOpacity = 1;
      stageRef.current?.style.setProperty("--charge", "0");
    };

    const handlePageShow = (ev: PageTransitionEvent) => {
      if (ev.persisted) resetAll();
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => {
      isActiveRef.current = false;
      window.removeEventListener("pageshow", handlePageShow);
      if (peekTimerRef.current !== null) window.clearTimeout(peekTimerRef.current);
      if (overdriveTimerRef.current !== null) window.clearTimeout(overdriveTimerRef.current);
      if (redirectTimerRef.current !== null) window.clearTimeout(redirectTimerRef.current);
      resetAll();
    };
  }, []);

  // Đóng dropdown Ngành học & Quick Peek khi click ra ngoài
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (majorBoxRef.current && !majorBoxRef.current.contains(e.target as Node)) {
        setMajorOpen(false);
      }
      setPeekInfo(null);
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  // Easter Egg gõ mã bí mật "KMA" (ngoài ô input)
  useEffect(() => {
    let buf = "";
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key.length !== 1) return;
      buf = (buf + e.key.toUpperCase()).slice(-3);
      let matched = 0;
      for (let i = 1; i <= buf.length; i++) {
        if ("KMA".startsWith(buf.slice(-i))) matched = i;
      }
      setKmaMatched(matched);
      if (buf === "KMA") {
        buf = "";
        setKmaMatched(3);
        window.setTimeout(() => setKmaMatched(0), 1200);
        rainActiveUntilRef.current = performance.now() + 4200;
        fireShockwave(true);
        playUnlockChime();
        orbitRef.current.speed = 5.4;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fireShockwave, playUnlockChime]);

  // Vòng lặp chính: 5 Card quỹ đạo + Bụi vàng chòm sao + Mưa KMA + Pháo hoa vàng
  useEffect(() => {
    const visualEl = visualRef.current;
    const canvas = canvasRef.current;
    if (!visualEl || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let tx = 0;
    let ty = 0;
    let mx = 0;
    let my = 0;
    let pointerX = 0;
    let pointerY = 0;
    let pointerActive = false;

    const motes = Array.from({ length: 44 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.45 + 0.5,
      vy: -(Math.random() * 0.00024 + 0.0001),
      vx: (Math.random() - 0.5) * 0.00014,
      a: Math.random() * 0.42 + 0.16,
    }));

    const rainDrops = Array.from({ length: 30 }, (_, i) => ({
      col: (i + 0.5) / 30,
      y: Math.random() * -1,
      speed: 0.34 + Math.random() * 0.42,
      len: 4 + (i % 4),
      chars: Array.from({ length: 7 }, (_, j) => RAIN_CHARS[(i + j) % RAIN_CHARS.length]),
    }));

    const resizeCanvas = () => {
      const rect = visualEl.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const getPointerAngle = (e: PointerEvent) => {
      const rect = cipherRef.current?.getBoundingClientRect();
      if (!rect) return 0;
      return Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2));
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        unlockPhaseRef.current !== "idle" ||
        target?.closest(".kma-portal-shield") ||
        target?.closest(".kma-portal-card") ||
        target?.closest("button") ||
        target?.closest("a")
      ) {
        return;
      }
      const o = orbitRef.current;
      o.isDragging = true;
      visualEl.classList.add("is-dragging");
      o.lastDragAngle = getPointerAngle(e);
      o.lastDragTime = performance.now();
      o.dragVelocity = 0;
      visualEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = visualEl.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
      pointerY = e.clientY - rect.top;
      pointerActive = true;
      tx = Math.max(-0.5, Math.min(0.5, pointerX / rect.width - 0.5));
      ty = Math.max(-0.5, Math.min(0.5, pointerY / rect.height - 0.5));

      const o = orbitRef.current;
      if (o.isDragging && unlockPhaseRef.current === "idle") {
        const now = performance.now();
        const cur = getPointerAngle(e);
        let delta = cur - o.lastDragAngle;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        o.angle += delta;
        const dtSec = Math.max(0.008, (now - o.lastDragTime) / 1000);
        o.dragVelocity = Math.max(-10, Math.min(10, delta / dtSec));
        o.lastDragAngle = cur;
        o.lastDragTime = now;
      }
    };

    const endDrag = () => {
      const o = orbitRef.current;
      if (!o.isDragging) return;
      o.isDragging = false;
      visualEl.classList.remove("is-dragging");
      if (unlockPhaseRef.current === "idle" && Math.abs(o.dragVelocity) > 0.2) {
        o.speed = o.dragVelocity;
      }
    };

    const onPointerLeave = () => {
      tx = 0;
      ty = 0;
      pointerActive = false;
    };

    visualEl.addEventListener("pointerdown", onPointerDown);
    visualEl.addEventListener("pointermove", onPointerMove);
    visualEl.addEventListener("pointerup", endDrag);
    visualEl.addEventListener("pointercancel", endDrag);
    visualEl.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    let lastTs = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      mx += (tx - mx) * 0.08;
      my += (ty - my) * 0.08;
      stageRef.current?.style.setProperty("--mx", mx.toFixed(4));
      stageRef.current?.style.setProperty("--my", my.toFixed(4));

      const o = orbitRef.current;
      if (!o.isDragging) {
        const desiredSpeed = unlockPhaseRef.current === "idle" && o.hoverSlowdown ? 0.1 : o.targetSpeed;
        const damp = Math.abs(o.speed - desiredSpeed) > 1.2 ? 2.4 : 6.5;
        o.speed += (desiredSpeed - o.speed) * Math.min(1, dt * damp);
        o.angle += o.speed * dt;
      }
      o.radiusFactor += (o.targetRadius - o.radiusFactor) * Math.min(1, dt * 10);
      o.cardScale += (o.targetScale - o.cardScale) * Math.min(1, dt * 10);
      o.cardOpacity += (o.targetOpacity - o.cardOpacity) * Math.min(1, dt * 12);

      const stageRect = cipherRef.current?.getBoundingClientRect();
      if (stageRect) {
        const ringSize = Math.min(470, stageRect.width * 0.94);
        const baseR = ringSize * (188 / 440);
        const rx = baseR * o.radiusFactor;
        const ry = baseR * 0.94 * o.radiusFactor;
        const count = ORBIT_ITEMS.length;

        for (let i = 0; i < count; i++) {
          const card = cardRefs.current[i];
          if (!card) continue;
          const theta = o.angle + (i * Math.PI * 2) / count;
          const x = Math.cos(theta) * rx;
          const y = Math.sin(theta) * ry;
          const depthScale = 0.94 + ((Math.sin(theta) + 1) / 2) * 0.11;
          const finalScale = depthScale * o.cardScale;
          card.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), 0) scale(${finalScale.toFixed(3)})`;
          card.style.opacity = o.cardOpacity.toFixed(3);
          card.style.zIndex = String(Math.round(10 + Math.sin(theta) * 5));
        }
      }

      const rect = visualEl.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      const boost = 1 + o.charge * 8;

      for (const m of motes) {
        m.x += m.vx * boost;
        m.y += m.vy * boost;
        if (m.y < -0.02) m.y = 1.02;
        if (m.x < -0.02) m.x = 1.02;
        if (m.x > 1.02) m.x = -0.02;

        let px = m.x * rect.width;
        let py = m.y * rect.height;

        if (pointerActive) {
          const dx = px - pointerX;
          const dy = py - pointerY;
          const dist = Math.hypot(dx, dy);
          if (dist < 125 && dist > 1) {
            const push = (1 - dist / 125) * 10;
            px += (dx / dist) * push;
            py += (dy / dist) * push;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(pointerX, pointerY);
            ctx.strokeStyle = `rgba(247, 231, 188, ${(1 - dist / 125) * 0.25})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(px, py, m.r + o.charge * 1.1, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(247, 231, 188, ${Math.min(0.9, m.a + o.charge * 0.45)})`;
        ctx.fill();
      }

      if (now < rainActiveUntilRef.current) {
        const remain = Math.min(1, (rainActiveUntilRef.current - now) / 900);
        ctx.font = "600 13px monospace";
        for (const d of rainDrops) {
          d.y += d.speed * dt;
          if (d.y > 1.18) {
            d.y = -0.1;
            d.chars[0] = RAIN_CHARS[Math.floor(Math.random() * RAIN_CHARS.length)];
          }
          const rxPos = d.col * rect.width;
          for (let k = 0; k < d.len; k++) {
            const ryPos = d.y * rect.height - k * 17;
            if (ryPos < -16 || ryPos > rect.height + 16) continue;
            const fade = (1 - k / d.len) * remain;
            ctx.fillStyle = k === 0
              ? `rgba(255, 252, 235, ${(0.88 * remain).toFixed(3)})`
              : `rgba(233, 196, 106, ${(0.52 * fade).toFixed(3)})`;
            ctx.fillText(d.chars[k % d.chars.length], rxPos, ryPos);
          }
        }
      }

      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.life -= dt * 1.35;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 245, 210, ${s.life.toFixed(3)})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      visualEl.removeEventListener("pointerdown", onPointerDown);
      visualEl.removeEventListener("pointermove", onPointerMove);
      visualEl.removeEventListener("pointerup", endDrag);
      visualEl.removeEventListener("pointercancel", endDrag);
      visualEl.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", resizeCanvas);
    };
  }, []);

  function switchMode(nextMode: "login" | "register") {
    if (nextMode === mode || unlockPhase !== "idle") return;
    setMode(nextMode);
    setLoginFeedback(null);
    setRegFeedback(null);
    stageRef.current?.style.setProperty("--mode-shift", nextMode === "login" ? "0" : "1");
    boostSeamPulse();
    playTick(nextMode === "login" ? 620 : 500, 0.04, 0.035);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", nextMode === "login" ? "/login" : "/register");
    }
  }

  function handleShieldClick(e: React.MouseEvent) {
    e.stopPropagation();
    if (unlockPhase !== "idle") return;
    setShieldTapped(true);
    window.setTimeout(() => setShieldTapped(false), 160);

    const now = performance.now();
    shieldClicksRef.current = shieldClicksRef.current.filter((t) => now - t < 1200);
    shieldClicksRef.current.push(now);

    if (shieldClicksRef.current.length >= 3) {
      shieldClicksRef.current = [];
      fireShockwave(true);
      spawnShieldSparks(30);
      playUnlockChime();
      orbitRef.current.speed = 6.2;
      orbitRef.current.radiusFactor = 1.15;
      setOverdrive(true);
      if (overdriveTimerRef.current !== null) window.clearTimeout(overdriveTimerRef.current);
      overdriveTimerRef.current = window.setTimeout(() => setOverdrive(false), 1600);
    } else {
      fireShockwave(false);
      orbitRef.current.radiusFactor = 1.1;
      orbitRef.current.speed += 1.4;
      playTick(620, 0.03, 0.03);
    }
  }

  function runUnlockAndRedirect() {
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      router.push("/dashboard");
      return;
    }

    setUnlockPhase("charging");
    boostSeamPulse();
    playTick(720, 0.05, 0.04);

    const totalMs = 1480;
    const start = performance.now();

    const step = (now: number) => {
      if (!isActiveRef.current) return;
      const raw = Math.min(1, (now - start) / totalMs);
      const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      const pct = Math.round(eased * 100);

      const o = orbitRef.current;
      o.charge = eased;
      stageRef.current?.style.setProperty("--charge", eased.toFixed(4));
      setChargePct(pct);

      if (raw < 0.64) {
        const p1 = raw / 0.64;
        o.targetSpeed = 0.3 + p1 * p1 * 7.4;
        o.targetRadius = 1 + Math.sin(p1 * Math.PI) * 0.06;
        o.targetScale = 1;
        o.targetOpacity = 1;
      } else {
        const p2 = (raw - 0.64) / 0.36;
        const converge = p2 * p2 * (3 - 2 * p2);
        o.targetSpeed = 7.8 + converge * 3.8;
        o.targetRadius = Math.max(0, 1 - converge);
        o.targetScale = Math.max(0.16, 1 - converge * 0.84);
        o.targetOpacity = Math.max(0, 1 - Math.max(0, (p2 - 0.55) / 0.45));
      }

      if (raw < 1) {
        window.requestAnimationFrame(step);
      } else {
        setUnlockPhase("unlocked");
        setChargePct(100);
        fireShockwave(true);
        playUnlockChime();
        redirectTimerRef.current = window.setTimeout(() => {
          if (!isActiveRef.current) return;
          setShowBloom(true);
          redirectTimerRef.current = window.setTimeout(() => {
            if (isActiveRef.current) router.push("/dashboard");
          }, 420);
        }, 420);
      }
    };

    window.requestAnimationFrame(step);
  }

  async function handleLoginSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingLogin || unlockPhase !== "idle") return;
    setLoginFeedback(null);

    const cleanEmail = loginEmail.trim();
    if (!cleanEmail) {
      setLoginFeedback({ type: "error", text: "Vui lòng nhập email đăng nhập." });
      triggerShake();
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setLoginFeedback({ type: "error", text: "Địa chỉ email chưa đúng định dạng." });
      triggerShake();
      return;
    }
    if (!loginPassword) {
      setLoginFeedback({ type: "error", text: "Vui lòng nhập mật khẩu." });
      triggerShake();
      return;
    }

    setSubmittingLogin(true);
    try {
      const data = await apiFetch<LoginResponse>("/auth/login", {
        method: "POST",
        body: { email: cleanEmail, password: loginPassword },
        skipAuth: true,
        redirectOn401: false,
      });

      if (!isActiveRef.current) return;
      if (!data?.token) {
        setLoginFeedback({ type: "error", text: "Phản hồi đăng nhập từ máy chủ không hợp lệ." });
        setSubmittingLogin(false);
        triggerShake();
        return;
      }

      setAuthToken(data.token);
      runUnlockAndRedirect();
    } catch (err) {
      if (!isActiveRef.current) return;
      const msg = err instanceof ApiError ? err.message : "Đăng nhập thất bại. Vui lòng thử lại.";
      setLoginFeedback({ type: "error", text: msg });
      setSubmittingLogin(false);
      triggerShake();
    }
  }

  function goRegStep(nextStep: 1 | 2) {
    setRegFeedback(null);
    if (nextStep === 2) {
      const cleanEmail = regEmail.trim();
      if (!cleanEmail) {
        setRegFeedback({ type: "error", text: "Vui lòng nhập email sinh viên." });
        triggerShake();
        return;
      }
      if (!EMAIL_PATTERN.test(cleanEmail)) {
        setRegFeedback({ type: "error", text: "Địa chỉ email chưa đúng định dạng." });
        triggerShake();
        return;
      }
      if (regPassword.length < 8) {
        setRegFeedback({ type: "error", text: "Mật khẩu phải có ít nhất 8 ký tự." });
        triggerShake();
        return;
      }
      if (regPassword !== regConfirm) {
        setRegFeedback({ type: "error", text: "Mật khẩu xác nhận chưa trùng khớp." });
        triggerShake();
        return;
      }
    }

    setStepAnimDir(nextStep === 2 ? "right" : "left");
    setRegStep(nextStep);
    boostSeamPulse();
    if (nextStep === 2) {
      fireShockwave(false);
      orbitRef.current.speed += 2.6;
      nudgeDial(36);
      window.setTimeout(() => playTick(740, 0.045, 0.04), 75);
    } else {
      playTick(480, 0.032, 0.03);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingReg) return;
    setRegFeedback(null);

    const cleanName = regFullName.trim();
    const cleanCode = regStudentCode.trim();
    const cleanEmail = regEmail.trim();
    const cleanClass = regClassName.trim();
    const parsedYear = Number(regAdmissionYear.trim());

    if (cleanName.length < 2) {
      setRegFeedback({ type: "error", text: "Vui lòng nhập họ và tên đầy đủ." });
      triggerShake();
      return;
    }
    if (cleanCode.length < 3 || /\s/.test(cleanCode)) {
      setRegFeedback({ type: "error", text: "Mã sinh viên không hợp lệ (VD: AT180324)." });
      triggerShake();
      return;
    }
    if (!cleanClass) {
      setRegFeedback({ type: "error", text: "Vui lòng nhập tên lớp (VD: CT9C)." });
      triggerShake();
      return;
    }
    if (!regAdmissionYear.trim() || !Number.isInteger(parsedYear) || parsedYear < 1990 || parsedYear > 2100) {
      setRegFeedback({ type: "error", text: "Năm nhập học phải là số nguyên hợp lệ." });
      triggerShake();
      return;
    }
    if (!agreed) {
      setRegFeedback({ type: "error", text: "Bạn cần đồng ý với Điều khoản và Quyền riêng tư." });
      triggerShake();
      return;
    }

    setSubmittingReg(true);
    try {
      const res = await apiFetch<RegisterResponse>("/auth/register", {
        method: "POST",
        body: {
          student_code: cleanCode,
          full_name: cleanName,
          email: cleanEmail,
          password: regPassword,
          major: regMajor,
          class_name: cleanClass,
          admission_year: parsedYear,
        },
        skipAuth: true,
        redirectOn401: false,
      });

      if (!isActiveRef.current) return;
      fireShockwave(true);
      spawnShieldSparks(32);
      playUnlockChime();
      boostSeamPulse();
      setLoginEmail(cleanEmail);
      setRegStep(1);
      setSubmittingReg(false);
      setMode("login");
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", "/login");
      }
      setLoginFeedback({
        type: "success",
        text: res?.message || "Tạo tài khoản thành công! Mời bạn đăng nhập.",
      });
      showPeek("✦ Đăng ký thành công!", "Tài khoản sinh viên KMA đã sẵn sàng — mời bạn đăng nhập.", 4000);
    } catch (err) {
      if (!isActiveRef.current) return;
      const msg = err instanceof ApiError ? err.message : "Đăng ký không thành công. Vui lòng thử lại.";
      setRegFeedback({ type: "error", text: msg });
      setSubmittingReg(false);
      triggerShake();
    }
  }

  function handleMagneticMove(e: React.PointerEvent<HTMLButtonElement>) {
    const btn = e.currentTarget;
    if (btn.disabled || unlockPhase !== "idle") return;
    const rect = btn.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const dx = (relX / rect.width - 0.5) * 8;
    const dy = (relY / rect.height - 0.5) * 5;
    btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 1.5).toFixed(1)}px, 0)`;
    btn.style.setProperty("--sx", `${relX.toFixed(1)}px`);
    btn.style.setProperty("--sy", `${relY.toFixed(1)}px`);
  }

  function handleMagneticLeave(e: React.PointerEvent<HTMLButtonElement>) {
    e.currentTarget.style.transform = "";
  }

  function handleRegPasswordChange(val: string) {
    setRegPassword(val);
    if (regFeedback) setRegFeedback(null);
    nudgeDial(12);
    const nextEval = evaluatePassword(val);
    if (nextEval.level === "strong" && lastPwLevelRef.current !== "strong") {
      fireShockwave(false);
      boostSeamPulse();
      playTick(880, 0.06, 0.04);
    }
    lastPwLevelRef.current = nextEval.level;
  }

  function handleStudentCodeChange(val: string) {
    setRegStudentCode(val);
    if (regFeedback) setRegFeedback(null);
    nudgeDial(12);
    const upper = val.trim().toUpperCase();
    if (upper.startsWith("CT") && regMajor !== "CNTT") setRegMajor("CNTT");
    else if (upper.startsWith("AT") && regMajor !== "ATTT") setRegMajor("ATTT");
    else if (upper.startsWith("DT") && regMajor !== "DTVT") setRegMajor("DTVT");
  }

  const stageClasses = [
    "kma-portal-stage",
    unlockPhase === "charging" ? "is-charging" : "",
    unlockPhase === "unlocked" ? "is-unlocked" : "",
    overdrive ? "is-overdrive" : "",
    passFocused ? "is-pass-focus" : "",
    anyPassRevealed ? "is-pass-revealed" : "",
    pwEval.level ? `pw-${pwEval.level}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <div ref={stageRef} className={stageClasses}>
        {/* 1. NỀN SVG DUY NHẤT PHỦ 100% TRANG (TỶ LỆ 58:42 + ĐƯỜNG CONG S) */}
        <svg className="kma-portal-bg-svg" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <radialGradient id="kpCrimsonVelvet" cx="29%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#8b141e" />
              <stop offset="52%" stopColor="#5d0b13" />
              <stop offset="100%" stopColor="#2c0409" />
            </radialGradient>
            <linearGradient id="kpPaperSurface" x1="0.5" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#faf3e6" />
              <stop offset="48%" stopColor="#fcf8f0" />
              <stop offset="100%" stopColor="#efe2cc" />
            </linearGradient>
            <linearGradient id="kpSeamGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e9c46a" stopOpacity="0.28" />
              <stop offset="28%" stopColor="#f7e7bc" stopOpacity="0.95" />
              <stop offset="68%" stopColor="#c69a47" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#e9c46a" stopOpacity="0.3" />
            </linearGradient>
            <filter id="kpCurveShadow" x="-10%" y="-5%" width="120%" height="110%">
              <feDropShadow dx="-14" dy="0" stdDeviation="20" floodColor="#190205" floodOpacity="0.46" />
            </filter>
          </defs>

          <rect width="1440" height="900" fill="url(#kpCrimsonVelvet)" />

          <g stroke="#e9c46a" fill="none" opacity="0.065">
            <circle cx="415" cy="450" r="265" strokeWidth="0.9" strokeDasharray="2 6" />
            <circle cx="415" cy="450" r="320" strokeWidth="0.8" />
            <circle cx="415" cy="450" r="375" strokeWidth="0.8" strokeDasharray="14 8" />
            <circle cx="415" cy="450" r="430" strokeWidth="0.7" strokeDasharray="3 10" />
          </g>

          <g stroke="#e9c46a" fill="none" opacity="0.28">
            <path d="M 0,740 C 170,765 320,825 490,900" strokeWidth="1.2" />
            <path d="M 0,782 C 165,805 310,852 440,900" strokeWidth="0.9" opacity="0.72" />
            <path d="M 0,824 C 145,840 270,872 375,900" strokeWidth="0.7" opacity="0.52" />
          </g>

          <path
            d="M 824,0 C 900,220 756,430 838,665 C 874,770 864,845 834,900 L 1440,900 L 1440,0 Z"
            fill="url(#kpPaperSurface)"
            filter="url(#kpCurveShadow)"
          />
          <path
            d="M 824,0 C 900,220 756,430 838,665 C 874,770 864,845 834,900"
            fill="none"
            stroke="url(#kpSeamGold)"
            strokeWidth="2"
          />
          <path
            ref={seamPulseRef}
            className="kma-portal-seam-pulse"
            d="M 824,0 C 900,220 756,430 838,665 C 874,770 864,845 834,900"
            fill="none"
            stroke="#fff6d6"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          <g stroke="#c69a47" fill="none" opacity="0.32">
            <path d="M 1440,26 C 1345,42 1280,104 1230,240" strokeWidth="1" />
            <path d="M 1440,60 C 1362,76 1306,130 1266,240" strokeWidth="0.8" opacity="0.72" />
            <path d="M 1110,900 C 1220,856 1324,840 1440,760" strokeWidth="1" />
            <path d="M 1168,900 C 1260,866 1348,852 1440,792" strokeWidth="0.8" opacity="0.72" />
          </g>
        </svg>

        {/* 2. VIGNETTE 4 MÉP TOÀN TRANG */}
        <div className="kma-portal-vignette" aria-hidden="true" />

        {/* 3. MÀN CHUYỂN MƯỢT SANG DASHBOARD */}
        <div className={`kma-portal-bloom ${showBloom ? "is-visible" : ""}`} aria-hidden="true">
          <div className="kma-portal-bloom-box">
            <svg width="46" height="48" viewBox="0 0 36 38" fill="none" style={{ margin: "0 auto" }}>
              <path
                d="M18 2L32 7.5V18.5C32 27.2 25.8 33.4 18 36C10.2 33.4 4 27.2 4 18.5V7.5L18 2Z"
                fill="#8b1218"
                stroke="#b8893a"
                strokeWidth="1.7"
              />
              <path d="m12.5 19.5 3.8 3.8 7.5-8.2" stroke="#faf6ef" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <h3>
              Chào mừng vào <span>Cổng sinh viên KMA</span>
            </h3>
            <p>Đang chuyển sang Dashboard...</p>
          </div>
        </div>

        {/* ================================================================
            NỬA TRÁI: KHIÊN 3D + 5 CARD QUỸ ĐẠO
            ================================================================ */}
        <section ref={visualRef} className="kma-portal-visual" aria-label="Biểu tượng và 5 phân hệ KMA Overall">
          <canvas ref={canvasRef} className="kma-portal-canvas" />

          <div className="kma-portal-top-left">
            <Link href="/" className="kma-portal-home-btn" aria-label="Quay về trang chủ">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Trang chủ</span>
            </Link>

            <div className="kma-portal-kma-hint" aria-hidden="true">
              <span>✦ Gõ phím</span>
              <kbd className={kmaMatched >= 1 ? "is-lit" : ""}>K</kbd>
              <kbd className={kmaMatched >= 2 ? "is-lit" : ""}>M</kbd>
              <kbd className={kmaMatched >= 3 ? "is-lit" : ""}>A</kbd>
              <span>để xem hiệu ứng mật mã</span>
            </div>
          </div>

          <button
            type="button"
            className="kma-portal-sound-btn"
            onClick={(e) => {
              e.stopPropagation();
              setSoundEnabled((v) => {
                const next = !v;
                soundEnabledRef.current = next;
                if (next) playTick(660, 0.04, 0.035);
                return next;
              });
            }}
            aria-label={soundEnabled ? "Tắt âm thanh hiệu ứng" : "Bật âm thanh hiệu ứng"}
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>{soundEnabled ? "Âm thanh: Bật" : "Âm thanh: Tắt"}</span>
          </button>

          <div ref={cipherRef} className="kma-portal-cipher">
            <div className="kma-portal-glow" aria-hidden="true" />
            <div ref={shockARef} className="kma-portal-shockwave" aria-hidden="true" />
            <div ref={shockBRef} className="kma-portal-shockwave kma-portal-shockwave--b" aria-hidden="true" />

            <svg className="kma-portal-svg" viewBox="0 0 440 440" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="kpShieldFace" x1="120" y1="95" x2="320" y2="345" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fffaf0" />
                  <stop offset="38%" stopColor="#f4e4be" />
                  <stop offset="76%" stopColor="#e4c890" />
                  <stop offset="100%" stopColor="#cfa968" />
                </linearGradient>
                <linearGradient id="kpShieldBevel" x1="125" y1="100" x2="315" y2="340" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fffef9" />
                  <stop offset="45%" stopColor="#f2dcab" />
                  <stop offset="100%" stopColor="#b48742" />
                </linearGradient>
                <linearGradient id="kpKeyholeDepth" x1="220" y1="175" x2="220" y2="270" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#4e060b" />
                  <stop offset="55%" stopColor="#760d14" />
                  <stop offset="100%" stopColor="#58080e" />
                </linearGradient>
                <linearGradient id="kpOrbitGold" x1="40" y1="40" x2="400" y2="400" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#f7e7bc" stopOpacity="0.88" />
                  <stop offset="50%" stopColor="#e9c46a" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#f7e7bc" stopOpacity="0.88" />
                </linearGradient>
              </defs>

              <circle cx="220" cy="220" r="188" stroke="url(#kpOrbitGold)" strokeWidth="1.15" opacity="0.75" />
              <circle className="kma-portal-pw-arc" cx="220" cy="220" r="158" stroke="#f7e7bc" strokeWidth="2.4" strokeLinecap="round" fill="none" />

              <g className="kma-portal-ring-cw">
                <circle cx="220" cy="220" r="168" stroke="rgba(247,231,188,0.32)" strokeWidth="1" strokeDasharray="3 9" />
                <circle cx="220" cy="32" r="4" fill="#fff3cf" />
                <circle cx="408" cy="220" r="3.5" fill="#e9c46a" />
                <circle cx="220" cy="408" r="4" fill="#fff3cf" />
                <circle cx="32" cy="220" r="3.5" fill="#e9c46a" />
              </g>

              <g className="kma-portal-ring-mode">
                <circle cx="220" cy="220" r="144" stroke="rgba(233,196,106,0.35)" strokeWidth="1" strokeDasharray="52 24" />
                <path d="M220 20l2.2 8.2 8.2 2.2-8.2 2.2-2.2 8.2-2.2-8.2-8.2-2.2 8.2-2.2Z" fill="#fff5d4" opacity="0.92" />
                <path d="M220 398l2.2 8.2 8.2 2.2-8.2 2.2-2.2 8.2-2.2-8.2-8.2-2.2 8.2-2.2Z" fill="#fff5d4" opacity="0.86" />
                <circle cx="352" cy="118" r="3.8" fill="#f7e7bc" />
                <circle cx="88" cy="322" r="3.8" fill="#f7e7bc" />
              </g>

              <g className="kma-portal-ring-ccw">
                <circle cx="220" cy="220" r="122" stroke="rgba(247,231,188,0.22)" strokeWidth="1" strokeDasharray="10 10" />
              </g>

              <g
                className={`kma-portal-shield ${shieldTapped ? "is-tapped" : ""}`}
                onClick={handleShieldClick}
                role="button"
                aria-label="Khiên mật mã KMA"
              >
                <path d="M220 100 L318 142 C314 236 284 294 220 338 C156 294 126 236 122 142 L220 100 Z" fill="url(#kpShieldBevel)" />
                <path d="M220 110 L308 148 C304 234 277 286 220 326 C163 286 136 234 132 148 L220 110 Z" fill="url(#kpShieldFace)" stroke="rgba(164, 120, 48, 0.34)" strokeWidth="1.2" />
                <path d="M220 120 L298 154 C294 230 270 278 220 315 C170 278 146 230 142 154 L220 120 Z" fill="none" stroke="rgba(255, 252, 240, 0.58)" strokeWidth="1" />
                <g className="kma-portal-lock">
                  <circle className="kma-portal-key-fill" cx="220" cy="196" r="24" />
                  <path className="kma-portal-key-fill" d="M206 212 H234 L242 268 H198 L206 212 Z" />
                  <circle cx="220" cy="196" r="24" fill="none" stroke="rgba(255, 248, 224, 0.42)" strokeWidth="1.1" />
                </g>
              </g>
            </svg>

            <div className="kma-portal-orbit">
              {ORBIT_ITEMS.map((item, idx) => {
                const Icon = item.Icon;
                const isCharged = overdrive || (unlockPhase !== "idle" && chargePct >= idx * 14);
                return (
                  <div
                    key={item.label}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    className={`kma-portal-card ${isCharged ? "is-charged" : ""}`}
                    data-tip={item.tip}
                    onPointerEnter={() => {
                      orbitRef.current.hoverSlowdown = true;
                    }}
                    onPointerLeave={() => {
                      orbitRef.current.hoverSlowdown = false;
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (unlockPhase !== "idle") return;
                      playTick(680, 0.035, 0.035);
                      showPeek(item.title, item.desc);
                    }}
                  >
                    <span className="kma-portal-card-ico">
                      <Icon size={16} strokeWidth={1.75} />
                    </span>
                    <span className="kma-portal-card-label">{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {pwEval.level && !peekInfo && (
            <div className={`kma-portal-pw-badge is-visible kma-portal-pw-badge--${pwEval.level}`} aria-live="polite">
              <span className="kma-portal-pw-dot" aria-hidden="true" />
              <span>{pwEval.text}</span>
            </div>
          )}

          <div className={`kma-portal-peek ${peekInfo ? "is-visible" : ""}`} aria-live="polite">
            <div className="kma-portal-peek-title">{peekInfo?.title}</div>
            <div className="kma-portal-peek-desc">{peekInfo?.desc}</div>
          </div>
        </section>

        {/* ================================================================
            NỬA PHẢI: FORM EDITORIAL TRỰC TIẾP TRÊN GIẤY DÓ
            ================================================================ */}
        <section className="kma-portal-form-col" aria-label="Biểu mẫu xác thực">
          <svg className="kma-portal-watermark" viewBox="0 0 400 400" fill="none" aria-hidden="true">
            <circle cx="200" cy="200" r="185" stroke="#8b1218" strokeWidth="1.2" strokeDasharray="6 10" />
            <circle cx="200" cy="200" r="150" stroke="#8f6724" strokeWidth="1" />
            <circle cx="200" cy="200" r="112" stroke="#8b1218" strokeWidth="1" strokeDasharray="28 14" />
            <path d="M200 105L262 132C260 192 242 230 200 258C158 230 140 192 138 132L200 105Z" stroke="#8b1218" strokeWidth="1.5" />
          </svg>

          <div className="kma-portal-form-center">
            <div className={`kma-portal-wrap ${shaking ? "is-shaking" : ""}`}>
              <span className="kma-portal-corner kma-portal-corner--tl" aria-hidden="true" />
              <span className="kma-portal-corner kma-portal-corner--tr" aria-hidden="true" />
              <span className="kma-portal-corner kma-portal-corner--bl" aria-hidden="true" />
              <span className="kma-portal-corner kma-portal-corner--br" aria-hidden="true" />

              {/* Brand căn giữa */}
              <div className="kma-portal-brand">
                <Link href="/" className="kma-portal-brand-row">
                  <svg className="kma-portal-brand-shield" viewBox="0 0 36 38" aria-hidden="true">
                    <path d="M18 2L32 7.5V18.5C32 27.2 25.8 33.4 18 36C10.2 33.4 4 27.2 4 18.5V7.5L18 2Z" fill="#8b1218" stroke="#d4a959" strokeWidth="1.8" />
                    <circle cx="18" cy="15.5" r="3.4" fill="#faf3e4" />
                    <path d="M16.2 18.5h3.6l.8 6.8h-5.2l.8-6.8Z" fill="#faf3e4" />
                  </svg>
                  <span className="kma-portal-brand-name">
                    KMA <b>Overall</b>
                  </span>
                </Link>
                <span className="kma-portal-brand-sub">Cổng sinh viên Học viện Kỹ thuật Mật mã</span>
              </div>

              <div className="kma-portal-star-div" aria-hidden="true">
                <svg viewBox="0 0 16 16"><path d="M8 0l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" /></svg>
              </div>

              <h1 className="kma-portal-title">
                {mode === "login" ? (
                  <>Chào mừng <span>trở lại</span></>
                ) : (
                  <>Tạo tài khoản <span>mới</span></>
                )}
              </h1>

              <div className="kma-portal-star-div" aria-hidden="true">
                <svg viewBox="0 0 16 16"><path d="M8 0l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" /></svg>
              </div>

              {/* Segmented Pill Switcher */}
              <div className="kma-portal-tabs" data-mode={mode} role="tablist">
                <button
                  type="button"
                  className={`kma-portal-tab ${mode === "login" ? "is-active" : ""}`}
                  role="tab"
                  aria-selected={mode === "login"}
                  onClick={() => switchMode("login")}
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  className={`kma-portal-tab ${mode === "register" ? "is-active" : ""}`}
                  role="tab"
                  aria-selected={mode === "register"}
                  onClick={() => switchMode("register")}
                >
                  Đăng ký
                </button>
                <span className="kma-portal-tab-rail" aria-hidden="true" />
              </div>

              {/* FORM ĐĂNG NHẬP */}
              {mode === "login" ? (
                <form onSubmit={handleLoginSubmit} noValidate>
                  <div className="kma-portal-fields">
                    {loginFeedback && (
                      <div
                        className={`kma-portal-alert ${loginFeedback.type === "error" ? "kma-portal-alert--err" : "kma-portal-alert--ok"}`}
                        role={loginFeedback.type === "error" ? "alert" : "status"}
                      >
                        <AlertCircle size={15} />
                        <span>{loginFeedback.text}</span>
                      </div>
                    )}

                    <div className="kma-portal-field">
                      <label htmlFor="kp-login-email">Email sinh viên</label>
                      <div className="kma-portal-input-box">
                        <Mail size={16} className="kma-portal-ico" aria-hidden="true" />
                        <input
                          id="kp-login-email"
                          type="email"
                          className="kma-portal-input"
                          placeholder="VD: at180324@actvn.edu.vn"
                          autoComplete="email"
                          value={loginEmail}
                          onChange={(e) => {
                            setLoginEmail(e.target.value);
                            if (loginFeedback) setLoginFeedback(null);
                            nudgeDial(12);
                          }}
                          disabled={submittingLogin || unlockPhase !== "idle"}
                        />
                      </div>
                    </div>

                    <div className="kma-portal-field">
                      <label htmlFor="kp-login-pass">Mật khẩu</label>
                      <div className="kma-portal-input-box">
                        <Lock size={16} className="kma-portal-ico" aria-hidden="true" />
                        <input
                          id="kp-login-pass"
                          type={showLoginPass ? "text" : "password"}
                          className="kma-portal-input kma-portal-input--eye"
                          placeholder="Nhập mật khẩu của bạn"
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => {
                            setLoginPassword(e.target.value);
                            if (loginFeedback) setLoginFeedback(null);
                            nudgeDial(12);
                          }}
                          onFocus={() => setPassFocused(true)}
                          onBlur={() => setPassFocused(false)}
                          onKeyUp={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
                          disabled={submittingLogin || unlockPhase !== "idle"}
                        />
                        <button
                          type="button"
                          className="kma-portal-eye"
                          onClick={() => {
                            setShowLoginPass((v) => !v);
                            playTick(600, 0.025, 0.025);
                          }}
                          aria-label={showLoginPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                          disabled={submittingLogin || unlockPhase !== "idle"}
                        >
                          {showLoginPass ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      {capsLockOn && (
                        <span className="kma-portal-caps">
                          <AlertCircle size={13} /> Phím Caps Lock đang bật.
                        </span>
                      )}
                    </div>

                    <div className="kma-portal-meta-row">
                      <label>
                        <input
                          type="checkbox"
                          checked={remember}
                          onChange={(e) => setRemember(e.target.checked)}
                          disabled={submittingLogin || unlockPhase !== "idle"}
                        />
                        <span>Ghi nhớ đăng nhập</span>
                      </label>
                      <button
                        type="button"
                        className="kma-portal-link"
                        onClick={() => setActiveModal("forgot")}
                        disabled={submittingLogin || unlockPhase !== "idle"}
                      >
                        Quên mật khẩu?
                      </button>
                    </div>

                    <button
                      type="submit"
                      className={`kma-portal-btn ${unlockPhase === "charging" ? "is-charging" : ""} ${unlockPhase === "unlocked" ? "is-unlocked" : ""}`}
                      onPointerMove={handleMagneticMove}
                      onPointerLeave={handleMagneticLeave}
                      disabled={submittingLogin || unlockPhase !== "idle"}
                    >
                      <span className="kma-portal-btn-sheen" aria-hidden="true" />
                      {unlockPhase !== "idle" && (
                        <span className="kma-portal-energy-fill" style={{ width: `${chargePct}%` }} aria-hidden="true" />
                      )}
                      <span className="kma-portal-btn-inner">
                        {unlockPhase !== "idle" && <KeyRound size={16} />}
                        <span>
                          {unlockPhase === "charging"
                            ? "Đang nạp năng lượng mở khóa"
                            : unlockPhase === "unlocked"
                              ? "Đã mở khóa • Vào Cổng sinh viên!"
                              : submittingLogin
                                ? "Đang xác thực..."
                                : "Đăng nhập"}
                        </span>
                        {unlockPhase !== "idle" && <span className="kma-portal-pct">{chargePct}%</span>}
                      </span>
                    </button>
                  </div>

                  <div className="kma-portal-or">hoặc</div>

                  <button
                    type="button"
                    className="kma-portal-google"
                    onClick={() =>
                      setLoginFeedback({
                        type: "error",
                        text: "Đăng nhập bằng Google hiện chưa được hỗ trợ. Vui lòng dùng email và mật khẩu.",
                      })
                    }
                    disabled={submittingLogin || unlockPhase !== "idle"}
                  >
                    <GoogleGlyph />
                    <span>Tiếp tục với Google</span>
                  </button>

                  <p className="kma-portal-switch">
                    Bạn chưa có tài khoản?{" "}
                    <button type="button" className="kma-portal-link" onClick={() => switchMode("register")}>
                      Đăng ký ngay
                    </button>
                  </p>
                </form>
              ) : (
                /* FORM ĐĂNG KÝ 2 BƯỚC */
                <form onSubmit={handleRegisterSubmit} noValidate>
                  <div className="kma-portal-stepper" role="tablist" aria-label="Tiến độ đăng ký">
                    <button
                      type="button"
                      className={`kma-portal-step-pill ${regStep === 1 ? "is-active" : "is-done"}`}
                      onClick={() => goRegStep(1)}
                    >
                      <span className="kma-portal-step-num">{regStep === 2 ? "✓" : "1"}</span>
                      <span>Tài khoản</span>
                    </button>
                    <button
                      type="button"
                      className={`kma-portal-step-pill ${regStep === 2 ? "is-active" : ""}`}
                      onClick={() => goRegStep(2)}
                    >
                      <span className="kma-portal-step-num">2</span>
                      <span>Hồ sơ KMA</span>
                    </button>
                  </div>

                  {regFeedback && (
                    <div
                      className={`kma-portal-alert ${regFeedback.type === "error" ? "kma-portal-alert--err" : "kma-portal-alert--ok"}`}
                      role={regFeedback.type === "error" ? "alert" : "status"}
                      style={{ marginBottom: 10 }}
                    >
                      <AlertCircle size={15} />
                      <span>{regFeedback.text}</span>
                    </div>
                  )}

                  {regStep === 1 ? (
                    <div key="step-1" className={`kma-portal-fields kma-portal-step-anim-${stepAnimDir}`}>
                      <div className="kma-portal-field">
                        <label htmlFor="kp-reg-email">Email sinh viên</label>
                        <div className="kma-portal-input-box">
                          <Mail size={16} className="kma-portal-ico" aria-hidden="true" />
                          <input
                            id="kp-reg-email"
                            type="email"
                            className="kma-portal-input"
                            placeholder="at180324@actvn.edu.vn"
                            autoComplete="email"
                            value={regEmail}
                            onChange={(e) => {
                              setRegEmail(e.target.value);
                              nudgeDial(12);
                            }}
                          />
                        </div>
                      </div>

                      <div className="kma-portal-field">
                        <label htmlFor="kp-reg-pass">Mật khẩu</label>
                        <div className="kma-portal-input-box">
                          <Lock size={16} className="kma-portal-ico" aria-hidden="true" />
                          <input
                            id="kp-reg-pass"
                            type={showRegPass ? "text" : "password"}
                            className="kma-portal-input kma-portal-input--eye"
                            placeholder="Tối thiểu 8 ký tự"
                            autoComplete="new-password"
                            value={regPassword}
                            onChange={(e) => handleRegPasswordChange(e.target.value)}
                            onFocus={() => setPassFocused(true)}
                            onBlur={() => setPassFocused(false)}
                            onKeyUp={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
                          />
                          <button
                            type="button"
                            className="kma-portal-eye"
                            onClick={() => {
                              setShowRegPass((v) => !v);
                              playTick(600, 0.025, 0.025);
                            }}
                            aria-label={showRegPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                          >
                            {showRegPass ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        {capsLockOn && (
                          <span className="kma-portal-caps">
                            <AlertCircle size={13} /> Phím Caps Lock đang bật.
                          </span>
                        )}
                      </div>

                      <div className="kma-portal-field">
                        <label htmlFor="kp-reg-confirm">Xác nhận mật khẩu</label>
                        <div className="kma-portal-input-box">
                          <Lock size={16} className="kma-portal-ico" aria-hidden="true" />
                          <input
                            id="kp-reg-confirm"
                            type={showRegConfirm ? "text" : "password"}
                            className="kma-portal-input kma-portal-input--eye"
                            placeholder="Nhập lại mật khẩu"
                            autoComplete="new-password"
                            value={regConfirm}
                            onChange={(e) => {
                              setRegConfirm(e.target.value);
                              nudgeDial(12);
                            }}
                            onFocus={() => setPassFocused(true)}
                            onBlur={() => setPassFocused(false)}
                          />
                          <button
                            type="button"
                            className="kma-portal-eye"
                            onClick={() => {
                              setShowRegConfirm((v) => !v);
                              playTick(600, 0.025, 0.025);
                            }}
                            aria-label={showRegConfirm ? "Ẩn xác nhận mật khẩu" : "Hiện xác nhận mật khẩu"}
                          >
                            {showRegConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="kma-portal-btn"
                        onPointerMove={handleMagneticMove}
                        onPointerLeave={handleMagneticLeave}
                        onClick={() => goRegStep(2)}
                      >
                        <span className="kma-portal-btn-sheen" aria-hidden="true" />
                        <span className="kma-portal-btn-inner">Tiếp tục →</span>
                      </button>
                    </div>
                  ) : (
                    <div key="step-2" className={`kma-portal-fields kma-portal-step-anim-${stepAnimDir}`}>
                      <div className="kma-portal-field">
                        <label htmlFor="kp-reg-name">Họ và tên</label>
                        <input
                          id="kp-reg-name"
                          type="text"
                          className="kma-portal-input kma-portal-input--no-ico"
                          placeholder="Nguyễn Văn A"
                          autoComplete="name"
                          value={regFullName}
                          onChange={(e) => {
                            setRegFullName(e.target.value);
                            nudgeDial(12);
                          }}
                          disabled={submittingReg}
                        />
                      </div>

                      <div className="kma-portal-row-2">
                        <div className="kma-portal-field">
                          <label htmlFor="kp-reg-code">Mã sinh viên</label>
                          <input
                            id="kp-reg-code"
                            type="text"
                            className="kma-portal-input kma-portal-input--no-ico"
                            placeholder="CT090305"
                            value={regStudentCode}
                            onChange={(e) => handleStudentCodeChange(e.target.value)}
                            disabled={submittingReg}
                          />
                        </div>
                        <div className="kma-portal-field">
                          <label htmlFor="kp-reg-class">Lớp</label>
                          <input
                            id="kp-reg-class"
                            type="text"
                            className="kma-portal-input kma-portal-input--no-ico"
                            placeholder="CT9C"
                            value={regClassName}
                            onChange={(e) => {
                              setRegClassName(e.target.value);
                              nudgeDial(12);
                            }}
                            disabled={submittingReg}
                          />
                        </div>
                      </div>

                      <div className="kma-portal-row-2">
                        <div className="kma-portal-field">
                          <label>Ngành học</label>
                          <div ref={majorBoxRef} className={`kma-portal-select ${majorOpen ? "is-open" : ""}`}>
                            <button
                              type="button"
                              className="kma-portal-select-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMajorOpen((v) => !v);
                                playTick(580, 0.025, 0.025);
                              }}
                              aria-haspopup="listbox"
                              aria-expanded={majorOpen}
                              disabled={submittingReg}
                            >
                              <span>{regMajor}</span>
                              <ChevronDown size={15} className="kma-portal-select-chev" />
                            </button>
                            {majorOpen && (
                              <div className="kma-portal-select-menu" role="listbox">
                                {MAJOR_OPTIONS.map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    className={`kma-portal-select-opt ${regMajor === opt ? "is-selected" : ""}`}
                                    onClick={() => {
                                      setRegMajor(opt);
                                      setMajorOpen(false);
                                      nudgeDial(12);
                                    }}
                                  >
                                    <span>{opt}</span>
                                    {regMajor === opt && <Check size={14} />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="kma-portal-field">
                          <label htmlFor="kp-reg-year">Năm nhập học</label>
                          <input
                            id="kp-reg-year"
                            type="number"
                            inputMode="numeric"
                            className="kma-portal-input kma-portal-input--no-ico"
                            placeholder="2024"
                            value={regAdmissionYear}
                            onChange={(e) => {
                              setRegAdmissionYear(e.target.value);
                              if (regFeedback) setRegFeedback(null);
                              nudgeDial(12);
                            }}
                            disabled={submittingReg}
                          />
                        </div>
                      </div>

                      <label className="kma-portal-agree">
                        <input
                          type="checkbox"
                          checked={agreed}
                          onChange={(e) => setAgreed(e.target.checked)}
                          disabled={submittingReg}
                        />
                        <span>
                          Tôi đồng ý với{" "}
                          <button type="button" className="kma-portal-link" onClick={() => setActiveModal("terms")}>
                            Điều khoản
                          </button>{" "}
                          &amp;{" "}
                          <button type="button" className="kma-portal-link" onClick={() => setActiveModal("privacy")}>
                            Quyền riêng tư
                          </button>
                        </span>
                      </label>

                      <div className="kma-portal-btn-row">
                        <button
                          type="button"
                          className="kma-portal-btn-back"
                          onClick={() => goRegStep(1)}
                          disabled={submittingReg}
                        >
                          ← Quay lại
                        </button>
                        <button
                          type="submit"
                          className="kma-portal-btn"
                          style={{ marginTop: 0 }}
                          onPointerMove={handleMagneticMove}
                          onPointerLeave={handleMagneticLeave}
                          disabled={submittingReg}
                        >
                          <span className="kma-portal-btn-sheen" aria-hidden="true" />
                          <span className="kma-portal-btn-inner">
                            {submittingReg ? "Đang tạo tài khoản..." : "Đăng ký tài khoản"}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  <p className="kma-portal-switch">
                    Đã có tài khoản?{" "}
                    <button type="button" className="kma-portal-link" onClick={() => switchMode("login")}>
                      Đăng nhập ngay
                    </button>
                  </p>
                </form>
              )}
            </div>
          </div>

          <footer className="kma-portal-footer">
            <span>© 2026 KMA Overall</span>
            <span className="kma-portal-footer-links">
              <button type="button" className="kma-portal-footer-btn" onClick={() => setActiveModal("terms")}>
                Điều khoản
              </button>
              <span>·</span>
              <button type="button" className="kma-portal-footer-btn" onClick={() => setActiveModal("privacy")}>
                Quyền riêng tư
              </button>
              <span>·</span>
              <button type="button" className="kma-portal-footer-btn" onClick={() => setActiveModal("help")}>
                Trợ giúp
              </button>
            </span>
          </footer>
        </section>
      </div>

      <AuthLegalModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        onConfirmRead={() => setAgreed(true)}
      />
    </>
  );
}
