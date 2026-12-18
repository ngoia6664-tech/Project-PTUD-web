"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import AuthFoxy from "./AuthFoxy";
import { shatterCard, snapPop, SHATTER_MS } from "./shatterCard";
import AuthTerminal, { KMA_LINES, LOGIN_LINES, type TermRun } from "./AuthTerminal";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  CircleHelp,
  Eye,
  EyeOff,
  Lock,
  Mail,
  UserRound,
  Volume2,
  VolumeX,
} from "lucide-react";
import AuthLegalModals, { type AuthModalKind } from "@/components/auth/AuthLegalModals";
import GoogleGlyph from "@/components/auth/GoogleGlyph";
import { ApiError, apiFetch, clearAuthToken, setAuthToken } from "@/lib/api";
import {
  formatQldtError,
  isStudentCodePrefix,
  isValidStudentCode,
  loginWithQldt,
  normalizeStudentCode,
  saveQldtSyncWarning,
} from "@/lib/qldtAuthApi";
import "./auth.css";
import "./auth-portal.css";

interface AuthPortalProps {
  initialMode: "login" | "register";
}

interface LoginResponse {
  token: string;
  message?: string;
}

interface AuthMeResponse {
  ok?: boolean;
  message?: string;
  user?: {
    id: number;
    role?: string;
    status?: string;
    full_name?: string;
    email?: string;
  };
}

interface RegisterResponse {
  message?: string;
  ok?: boolean;
}

type Phase = "idle" | "verifying" | "stamp" | "snap" | "shatter";
const TERM_MQ = "(min-width: 1024px) and (min-height: 560px)";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAJOR_OPTIONS = ["CNTT", "ATTT", "DTVT"] as const;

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
  const [useQldtLogin, setUseQldtLogin] = useState(true);
  const [loginStudentCode, setLoginStudentCode] = useState("");
  const [studentCodeTouched, setStudentCodeTouched] = useState(false);
  const [studentCodeError, setStudentCodeError] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [remember, setRemember] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [loginFeedback, setLoginFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [submittingLogin, setSubmittingLogin] = useState(false);

  // Unlock animation state
  // Các pha chuỗi đăng nhập: idle → verifying → stamp (dấu cộp) → snap (Foxy búng tay) → shatter (cả trang vỡ thành mảnh + chuyển trang).
  const [phase, setPhase] = useState<Phase>("idle");
  const [termRun, setTermRun] = useState<TermRun | null>(null);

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
  const [glanceKey, setGlanceKey] = useState(0);
  const [snapKey, setSnapKey] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [kmaMatched, setKmaMatched] = useState(0);

  // DOM & animation refs
  const stageRef = useRef<HTMLDivElement>(null);
  const pop = useRef<ReturnType<typeof snapPop> | null>(null);
  const majorBoxRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundEnabledRef = useRef(true);
  const isActiveRef = useRef(true);
  const lastPwLevelRef = useRef<PwLevel>("");
  const seqTimers = useRef<number[]>([]);
  const termSeq = useRef(0);


  const pwEval = mode === "register" ? evaluatePassword(regPassword) : { level: "" as PwLevel, text: "" };
  const pwLit =
    pwEval.level === "strong" ? 8 : Math.min(pwEval.level === "medium" ? 7 : 3, Math.max(regPassword.length, pwEval.level === "medium" ? 4 : 0));
  const anyPassRevealed = (mode === "login" && showLoginPass) || (mode === "register" && (showRegPass || showRegConfirm));

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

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

  const triggerShake = useCallback(() => {
    setShaking(false);
    window.requestAnimationFrame(() => setShaking(true));
    window.setTimeout(() => setShaking(false), 400);
  }, []);

  // Next.js 16 <Activity> reset guard (chống kẹt state khi đăng xuất quay lại /login)
  useEffect(() => {
    isActiveRef.current = true;
    const resetAll = () => {
      setLoginPassword("");
      setStudentCodeError("");
      setStudentCodeTouched(false);
      setShowLoginPass(false);
      setCapsLockOn(false);
      setLoginFeedback(null);
      setSubmittingLogin(false);
      setPhase("idle");
    };

    const handlePageShow = (ev: PageTransitionEvent) => {
      if (ev.persisted) resetAll();
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => {
      isActiveRef.current = false;
      window.removeEventListener("pageshow", handlePageShow);
      seqTimers.current.forEach((t) => window.clearTimeout(t));
      seqTimers.current = [];
      resetAll();
    };
  }, []);

  // Đóng dropdown Ngành học khi click ra ngoài
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (majorBoxRef.current && !majorBoxRef.current.contains(e.target as Node)) {
        setMajorOpen(false);
      }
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
        setTermRun({ id: ++termSeq.current, lines: KMA_LINES });
        playUnlockChime();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playUnlockChime]);

  function switchMode(nextMode: "login" | "register") {
    if (nextMode === mode || phase !== "idle") return;
    if (mode === "login" && nextMode === "register") setGlanceKey((k) => k + 1);
    setMode(nextMode);
    setLoginFeedback(null);
    setRegFeedback(null);
    playTick(nextMode === "login" ? 620 : 500, 0.04, 0.035);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", nextMode === "login" ? "/login" : "/register");
    }
  }

  // Chuỗi thành công dùng chung cho đường thật và bản mô phỏng dev (simulate: không push, tự về trạng thái đầu để xem lại)
  // Mốc (ms từ lúc dấu rơi): 0 dấu → 550 Foxy búng → 1060 khung búng: starburst + sóng + cả trang vỡ + push → (mô phỏng) +SHATTER_MS+300 reset
  function runSuccessSequence(simulate: boolean, targetPath = "/dashboard") {
    const later = (fn: () => void, ms: number) => {
      seqTimers.current.push(
        window.setTimeout(() => {
          if (isActiveRef.current) fn();
        }, ms),
      );
    };
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const foxyEl = () => stageRef.current?.querySelector<HTMLElement>(".kma-foxy-auth") ?? null;
    // khung búng: starburst + sóng, Foxy bản sao lên lớp riêng trên các mảnh
    const snapMoment = () => {
      const f = foxyEl();
      if (!f) return;
      pop.current = snapPop(f);
      playTick(1500, 0.03, 0.05);
    };
    const go = () => {
      if (!reduced) snapMoment();
      setPhase("shatter");
      if (!reduced && stageRef.current) {
        shatterCard(stageRef.current, foxyEl(), !simulate, pop.current?.ghost);
      }
      if (process.env.NODE_ENV !== "production" && simulate) {
        later(() => {
          pop.current?.restore();
          pop.current = null;
          setPhase("idle");
          setLoginFeedback(null);
          setSubmittingLogin(false);
        }, SHATTER_MS + 300);
        return;
      }
      router.push(targetPath);
    };

    setPhase("stamp");
    playUnlockChime();
    if (reduced) {
      later(() => setPhase("shatter"), 250);
      later(go, 400);
      return;
    }
    if (window.matchMedia(TERM_MQ).matches) setTermRun({ id: ++termSeq.current, lines: LOGIN_LINES, charMs: 14, holdMs: 1800 });
    later(() => {
      setPhase("snap");
      setSnapKey((k) => k + 1);
    }, 550);
    later(go, 1060); // khung búng của clip snap ≈ 480ms sau khi Foxy bắt đầu: starburst + sóng + vỡ trang cùng lúc, không hit-stop
  }

  function handleLoginStudentCodeChange(raw: string) {
    const normalized = normalizeStudentCode(raw);
    setLoginStudentCode(normalized);
    if (loginFeedback) setLoginFeedback(null);
    if (!normalized) {
      setStudentCodeError("");
      return;
    }
    if (
      !isStudentCodePrefix(normalized) ||
      normalized.length >= 8 ||
      studentCodeTouched
    ) {
      setStudentCodeError(
        isValidStudentCode(normalized)
          ? ""
          : "Mã sinh viên gồm 2 chữ cái viết hoa và 6 chữ số (VD: CT090304).",
      );
    } else {
      setStudentCodeError("");
    }
  }

  function handleLoginStudentCodeBlur() {
    setStudentCodeTouched(true);
    if (loginStudentCode && !isValidStudentCode(loginStudentCode)) {
      setStudentCodeError(
        "Mã sinh viên gồm 2 chữ cái viết hoa và 6 chữ số (VD: CT090304).",
      );
    }
  }

  async function handleLoginSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingLogin || phase !== "idle") return;
    setLoginFeedback(null);

    let token = "";
    let shouldSaveSyncWarning = false;
    let conflicts = 0;

    if (useQldtLogin) {
      const cleanCode = normalizeStudentCode(loginStudentCode);
      setLoginStudentCode(cleanCode);
      setStudentCodeTouched(true);

      if (!cleanCode) {
        setStudentCodeError("Vui lòng nhập mã sinh viên.");
        triggerShake();
        return;
      }
      if (!isValidStudentCode(cleanCode)) {
        setStudentCodeError(
          "Mã sinh viên gồm 2 chữ cái viết hoa và 6 chữ số (VD: CT090304).",
        );
        triggerShake();
        return;
      }
      setStudentCodeError("");

      if (!loginPassword) {
        setLoginFeedback({ type: "error", text: "Vui lòng nhập mật khẩu qldt." });
        triggerShake();
        return;
      }

      // Lưu tạm vào biến cục bộ và xóa ngay mật khẩu khỏi React state
      const passwordToSend = loginPassword;
      setLoginPassword("");

      setSubmittingLogin(true);
      setPhase("verifying");
      try {
        const data = await loginWithQldt(cleanCode, passwordToSend);
        if (!isActiveRef.current) return;
        if (!data?.token) {
          setLoginFeedback({
            type: "error",
            text: "Phản hồi đăng nhập từ máy chủ không hợp lệ.",
          });
          setSubmittingLogin(false);
          setPhase("idle");
          triggerShake();
          return;
        }
        token = data.token;
        shouldSaveSyncWarning = data.sync?.ok === false;
        conflicts = data.counts?.manualConflicts ?? 0;
      } catch (err) {
        if (!isActiveRef.current) return;
        setLoginFeedback({ type: "error", text: formatQldtError(err) });
        setSubmittingLogin(false);
        setPhase("idle");
        triggerShake();
        return;
      }
    } else {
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
      setPhase("verifying");
      try {
        const data = await apiFetch<LoginResponse>("/auth/login", {
          method: "POST",
          body: { email: cleanEmail, password: loginPassword },
          skipAuth: true,
          redirectOn401: false,
        });

        if (!isActiveRef.current) return;
        if (!data?.token) {
          setLoginFeedback({
            type: "error",
            text: "Phản hồi đăng nhập từ máy chủ không hợp lệ.",
          });
          setSubmittingLogin(false);
          setPhase("idle");
          triggerShake();
          return;
        }
        token = data.token;
      } catch (err) {
        if (!isActiveRef.current) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : "Đăng nhập thất bại. Vui lòng thử lại.";
        setLoginFeedback({ type: "error", text: msg });
        setSubmittingLogin(false);
        setPhase("idle");
        triggerShake();
        return;
      }
    }

    setAuthToken(token);
    if (shouldSaveSyncWarning) {
      saveQldtSyncWarning();
    } else if (conflicts > 0) {
      saveQldtSyncWarning(`Có ${conflicts} buổi nhập tay trùng với lịch trường, hãy sửa hoặc xóa ở trang Lịch học.`);
    }

    let targetPath = "/dashboard";
    try {
      const me = await apiFetch<AuthMeResponse>("/auth/me", {
        method: "GET",
        redirectOn401: false,
      });
      if (!isActiveRef.current) return;
      if (!me || me.ok === false || !me.user || typeof me.user.role !== "string") {
        throw new Error("Invalid auth/me response");
      }
      targetPath = me.user.role === "admin" ? "/admin" : "/dashboard";
    } catch {
      if (!isActiveRef.current) return;
      clearAuthToken();
      setLoginFeedback({
        type: "error",
        text: "Không lấy được thông tin tài khoản",
      });
      setSubmittingLogin(false);
      setPhase("idle");
      triggerShake();
      return;
    }

    runSuccessSequence(false, targetPath);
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
    if (nextStep === 2) {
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
      playUnlockChime();
      setLoginEmail(cleanEmail);
      setRegStep(1);
      setSubmittingReg(false);
      setSnapKey((k) => k + 1);
      setMode("login");
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", "/login");
      }
      setLoginFeedback({
        type: "success",
        text: res?.message || "Tạo tài khoản thành công! Mời bạn đăng nhập.",
      });
    } catch (err) {
      if (!isActiveRef.current) return;
      const msg = err instanceof ApiError ? err.message : "Đăng ký không thành công. Vui lòng thử lại.";
      setRegFeedback({ type: "error", text: msg });
      setSubmittingReg(false);
      triggerShake();
    }
  }

  function handleRegPasswordChange(val: string) {
    setRegPassword(val);
    if (regFeedback) setRegFeedback(null);
    const nextEval = evaluatePassword(val);
    if (nextEval.level === "strong" && lastPwLevelRef.current !== "strong") {
      playTick(880, 0.06, 0.04);
    }
    lastPwLevelRef.current = nextEval.level;
  }

  function handleStudentCodeChange(val: string) {
    setRegStudentCode(val);
    if (regFeedback) setRegFeedback(null);
    const upper = val.trim().toUpperCase();
    if (upper.startsWith("CT") && regMajor !== "CNTT") setRegMajor("CNTT");
    else if (upper.startsWith("AT") && regMajor !== "ATTT") setRegMajor("ATTT");
    else if (upper.startsWith("DT") && regMajor !== "DTVT") setRegMajor("DTVT");
  }

  const stageClasses = [
    "kma-portal-stage",
    phase !== "idle" ? `is-${phase}` : "",
    anyPassRevealed ? "is-pass-revealed" : "",
    pwEval.level ? `pw-${pwEval.level}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <div ref={stageRef} className={stageClasses}>
        {/* Thanh đen mỏng: logo + Trợ giúp / Âm thanh / Trang chủ */}
        <header className="kma-portal-topbar">
          <Link href="/" className="kma-portal-logo" aria-label="KMA Overall, về trang chủ">
            <svg className="kma-portal-logo-shield" viewBox="0 0 36 38" aria-hidden="true">
              <path d="M18 2L32 7.5V18.5C32 27.2 25.8 33.4 18 36C10.2 33.4 4 27.2 4 18.5V7.5L18 2Z" fill="#8b1218" stroke="#fff7e8" strokeWidth="2" />
              <circle cx="18" cy="15.5" r="3.4" fill="#fff7e8" />
              <path d="M16.2 18.5h3.6l.8 6.8h-5.2l.8-6.8Z" fill="#fff7e8" />
            </svg>
            <span>KMA</span>
            <b>Overall</b>
          </Link>
          <nav className="kma-portal-topbar-actions" aria-label="Tiện ích">
            <button type="button" className="kma-portal-top-btn" aria-label="Trợ giúp" onClick={() => setActiveModal("help")}>
              <CircleHelp size={14} aria-hidden="true" />
              <span>Trợ giúp</span>
            </button>
            <button
              type="button"
              className="kma-portal-top-btn"
              onClick={() => {
                setSoundEnabled((v) => {
                  const next = !v;
                  soundEnabledRef.current = next;
                  if (next) playTick(660, 0.04, 0.035);
                  return next;
                });
              }}
              aria-label={soundEnabled ? "Tắt âm thanh hiệu ứng" : "Bật âm thanh hiệu ứng"}
            >
              {soundEnabled ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
              <span>{soundEnabled ? "Âm thanh: Bật" : "Âm thanh: Tắt"}</span>
            </button>
            <Link href="/" className="kma-portal-top-btn" aria-label="Quay về trang chủ">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Trang chủ</span>
            </Link>
          </nav>
        </header>

        <main className="kma-portal-main">
          {/* Bên trái: đặt thẳng lên nền, không khung */}
          <section className="kma-portal-intro" aria-label="Giới thiệu KMA Overall">
            <h1 className="kma-portal-hero-title">
              Học, <mark>chia sẻ</mark> và kết nối
            </h1>
            <p className="kma-portal-hero-desc">
              Cổng sinh viên Học viện Kỹ thuật Mật mã: tính GPA, xem lộ trình, lịch học và tin học vụ ở một nơi.
            </p>
            <ul className="kma-portal-chips" aria-label="Tính năng chính">
              <li>GPA</li>
              <li>Lịch học</li>
              <li>Thư viện</li>
            </ul>
            <div className="kma-portal-kma-hint" aria-hidden="true">
              <span>Gõ phím</span>
              <kbd className={kmaMatched >= 1 ? "is-lit" : ""}>K</kbd>
              <kbd className={kmaMatched >= 2 ? "is-lit" : ""}>M</kbd>
              <kbd className={kmaMatched >= 3 ? "is-lit" : ""}>A</kbd>
              <span>để xem hiệu ứng mật mã</span>
            </div>
            <AuthTerminal run={termRun} />
          </section>

          {/* Bên phải: thẻ form */}
          <section className="kma-portal-form-col" aria-label="Biểu mẫu xác thực">
            <div className={`kma-portal-wrap ${shaking ? "is-shaking" : ""}`}>
              <span className="kma-portal-tag" aria-hidden="true">Cổng sinh viên</span>
              {(phase === "stamp" || phase === "snap" || phase === "shatter") && (
                <span className="kma-portal-stamp" role="status">Đã xác thực ✓</span>
              )}

              <h2 className="kma-portal-title">
                {mode === "login" ? (
                  <>Chào mừng <mark>trở lại</mark></>
                ) : (
                  <>Tạo tài khoản <mark>mới</mark></>
                )}
              </h2>

              <div className="kma-portal-tabs-wrap">
                <AuthFoxy glanceKey={glanceKey} snapKey={snapKey} />
                <div
                  className="kma-portal-tabs"
                  data-mode={mode}
                  role="tablist"
                >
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
                </div>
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

                    <label className="kma-portal-qldt-toggle" htmlFor="kp-login-qldt">
                      <input
                        id="kp-login-qldt"
                        type="checkbox"
                        checked={useQldtLogin}
                        onChange={(e) => {
                          setUseQldtLogin(e.target.checked);
                          setLoginFeedback(null);
                          setStudentCodeError("");
                          setStudentCodeTouched(false);
                          setLoginPassword("");
                        }}
                        disabled={submittingLogin || phase !== "idle"}
                      />
                      <span>Đăng nhập bằng tài khoản trường (qldt)</span>
                    </label>

                    {useQldtLogin ? (
                      <div className="kma-portal-field">
                        <label htmlFor="kp-login-student-code">Mã sinh viên</label>
                        <div className="kma-portal-input-box">
                          <UserRound size={16} className="kma-portal-ico" aria-hidden="true" />
                          <input
                            id="kp-login-student-code"
                            type="text"
                            className={`kma-portal-input ${studentCodeError ? "kma-portal-input--error" : ""}`}
                            placeholder="VD: CT090304"
                            autoComplete="username"
                            autoCapitalize="characters"
                            spellCheck={false}
                            value={loginStudentCode}
                            onChange={(e) => handleLoginStudentCodeChange(e.target.value)}
                            onBlur={handleLoginStudentCodeBlur}
                            aria-invalid={Boolean(studentCodeError)}
                            aria-describedby={
                              studentCodeError ? "kp-login-student-code-err" : undefined
                            }
                            disabled={submittingLogin || phase !== "idle"}
                          />
                        </div>
                        {studentCodeError && (
                          <span
                            id="kp-login-student-code-err"
                            className="kma-portal-field-error"
                            role="alert"
                          >
                            <AlertCircle size={13} aria-hidden="true" />
                            <span>{studentCodeError}</span>
                          </span>
                        )}
                      </div>
                    ) : (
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
                            }}
                            disabled={submittingLogin || phase !== "idle"}
                          />
                        </div>
                      </div>
                    )}

                    <div className="kma-portal-field">
                      <label htmlFor="kp-login-pass">
                        {useQldtLogin ? "Mật khẩu qldt" : "Mật khẩu"}
                      </label>
                      <div className="kma-portal-input-box">
                        <Lock size={16} className="kma-portal-ico" aria-hidden="true" />
                        <input
                          id="kp-login-pass"
                          type={showLoginPass ? "text" : "password"}
                          className="kma-portal-input kma-portal-input--eye"
                          placeholder={
                            useQldtLogin
                              ? "Nhập mật khẩu cổng qldt"
                              : "Nhập mật khẩu của bạn"
                          }
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => {
                            setLoginPassword(e.target.value);
                            if (loginFeedback) setLoginFeedback(null);
                          }}
                          onKeyUp={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
                          disabled={submittingLogin || phase !== "idle"}
                        />
                        <button
                          type="button"
                          className="kma-portal-eye"
                          onClick={() => {
                            setShowLoginPass((v) => !v);
                            playTick(600, 0.025, 0.025);
                          }}
                          aria-label={showLoginPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                          disabled={submittingLogin || phase !== "idle"}
                        >
                          {showLoginPass ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      {useQldtLogin && (
                        <span className="kma-portal-field-hint">
                          Mật khẩu chỉ dùng để đăng nhập qldt, KMA Overall không lưu mật khẩu.
                        </span>
                      )}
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
                          disabled={submittingLogin || phase !== "idle"}
                        />
                        <span>Ghi nhớ đăng nhập</span>
                      </label>
                      <button
                        type="button"
                        className="kma-portal-link"
                        onClick={() => setActiveModal("forgot")}
                        disabled={submittingLogin || phase !== "idle"}
                      >
                        Quên mật khẩu?
                      </button>
                    </div>

                    {submittingLogin && useQldtLogin && phase === "verifying" && (
                      <div className="kma-portal-sync-status" role="status">
                        Đang đồng bộ dữ liệu từ trường, khoảng vài chục giây…
                      </div>
                    )}

                    <button type="submit" className="kma-portal-btn" disabled={submittingLogin || phase !== "idle"}>
                      <span className="kma-portal-btn-inner">
                        {phase === "idle"
                          ? "Đăng nhập"
                          : phase === "verifying"
                            ? useQldtLogin
                              ? "Đang đồng bộ…"
                              : "ĐANG XÁC THỰC…"
                            : "Đã xác thực ✓"}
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
                        text: "Đăng nhập bằng Google hiện chưa được hỗ trợ. Vui lòng dùng tài khoản qldt hoặc email và mật khẩu.",
                      })
                    }
                    disabled={submittingLogin || phase !== "idle"}
                  >
                    <GoogleGlyph />
                    <span>Tiếp tục với Google</span>
                  </button>

                  <p className="kma-portal-switch">
                    Chưa có tài khoản?{" "}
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
                        <div className={`kma-portal-pwbar kma-portal-pwbar--${pwEval.level || "none"}`} aria-hidden="true">
                          {Array.from({ length: 8 }, (_, i) => (
                            <i key={i} className={i < pwLit ? "is-on" : ""} />
                          ))}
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
                            }}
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
                        onClick={() => goRegStep(2)}
                      >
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
                          disabled={submittingReg}
                        >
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
          </section>
        </main>

      </div>

      <AuthLegalModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        onConfirmRead={() => setAgreed(true)}
      />
    </>
  );
}
