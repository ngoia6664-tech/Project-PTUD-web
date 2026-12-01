"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { playDoorWhoosh, playKeyTick, playUnlockChime } from "./sfx";

/**
 * Intro ~5.3 giây "Mở khóa KMA Overall" lấy cảm hứng từ Logo Học viện Kỹ thuật Mật mã:
 * - Hồi 1 (0.0s -> 1.05s): Ánh sáng cực quang đỏ/vàng dịu + 3 vòng mật mã đồng tâm + Ổ khóa Khiên KMA lấy nét mượt.
 * - Hồi 2 (1.05s -> 2.85s): Tự động gõ từng ký tự "KMA OVERALL" trượt mượt; mỗi chữ nhích vòng mật mã 1 nấc & nạp sáng khiên.
 * - Hồi 3 (2.85s -> 4.05s): Chìa khóa giữa cuốn sách xoay 90°, sao vàng lóe tia, gọng khóa bật lò xo, 2 sóng năng lượng + tia sáng rạch dọc khe cửa.
 * - Hồi 4 (4.05s -> 5.3s): 2 cánh cửa tách mượt sang trái & phải, nối liền với cú zoom nhẹ vào Section 1 Trang Home.
 */

interface HomeIntroOverlayProps {
  open: boolean;
  onDoorOpen?: () => void;
  onFinish: () => void;
}

const PASSCODE_TEXT = "KMA OVERALL";
const PASSCODE_CHARS = PASSCODE_TEXT.split("");

// Hạt bụi vàng cố định (deterministic) để tránh lệch hydration
const DUST_MOTES = [
  { x: "14%", y: "22%", size: 2.5, delay: "0s", dur: "6.4s" },
  { x: "24%", y: "74%", size: 2, delay: "-1.8s", dur: "7.2s" },
  { x: "32%", y: "34%", size: 3, delay: "-3.1s", dur: "5.8s" },
  { x: "41%", y: "82%", size: 2, delay: "-0.7s", dur: "6.9s" },
  { x: "58%", y: "18%", size: 2.5, delay: "-2.4s", dur: "6.1s" },
  { x: "69%", y: "30%", size: 2, delay: "-4.2s", dur: "7.6s" },
  { x: "76%", y: "72%", size: 3, delay: "-1.1s", dur: "6.5s" },
  { x: "86%", y: "26%", size: 2, delay: "-3.6s", dur: "7.1s" },
  { x: "82%", y: "56%", size: 2.2, delay: "-0.4s", dur: "5.9s" },
  { x: "19%", y: "52%", size: 2.2, delay: "-2.9s", dur: "6.7s" },
  { x: "48%", y: "14%", size: 2, delay: "-1.5s", dur: "7.4s" },
  { x: "54%", y: "86%", size: 2.4, delay: "-3.8s", dur: "6.2s" },
];

export default function HomeIntroOverlay({
  open,
  onDoorOpen,
  onFinish,
}: HomeIntroOverlayProps) {
  const [phase, setPhase] = useState<
    "idle" | "appear" | "typing" | "unlock" | "open"
  >("idle");
  const [typedCount, setTypedCount] = useState(0);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Hồi 1 (0.16s): Ánh sáng + vòng mật mã + ổ khóa KMA lấy nét xuất hiện
    const tAppear = window.setTimeout(() => {
      setPhase("appear");
    }, 160);

    // Hồi 2 (1.05s): Gõ từng chữ "KMA OVERALL" với phản hồi cơ học
    let typeInterval: number | null = null;
    const tTyping = window.setTimeout(() => {
      setPhase("typing");
      let idx = 0;
      typeInterval = window.setInterval(() => {
        idx += 1;
        setTypedCount(idx);
        const ch = PASSCODE_CHARS[idx - 1];
        if (ch && ch !== " ") {
          playKeyTick(idx);
        }
        if (idx >= PASSCODE_TEXT.length && typeInterval !== null) {
          window.clearInterval(typeInterval);
          typeInterval = null;
        }
      }, 130);
    }, 1050);

    // Hồi 3 (2.85s): Xoay chìa, bật càng khóa, phát 2 sóng năng lượng + tia rạch dọc
    const tUnlock = window.setTimeout(() => {
      setTypedCount(PASSCODE_TEXT.length);
      setPhase("unlock");
      playUnlockChime();
    }, 2850);

    // Hồi 4 (4.05s): Tách 2 cánh cửa trượt mượt & kích hoạt camera zoom nhẹ vào Home
    const tOpen = window.setTimeout(() => {
      setPhase("open");
      playDoorWhoosh();
      onDoorOpen?.();
    }, 4050);

    // Hoàn tất (5.3s): Gỡ overlay
    const tDone = window.setTimeout(() => {
      onFinish();
    }, 5300);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onFinish();
      }
    }
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(tAppear);
      window.clearTimeout(tTyping);
      window.clearTimeout(tUnlock);
      window.clearTimeout(tOpen);
      window.clearTimeout(tDone);
      if (typeInterval !== null) window.clearInterval(typeInterval);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onDoorOpen, onFinish]);

  if (!open) return null;

  const charge = typedCount / PASSCODE_TEXT.length;
  const ringStepDeg = typedCount * 12;

  return (
    <div
      className={`home-intro home-intro--${phase}`}
      role="dialog"
      aria-modal="true"
      aria-label="Mở khóa cổng không gian KMA Overall"
      style={
        {
          "--intro-charge": charge.toFixed(3),
          "--ring-step": `${ringStepDeg}deg`,
        } as CSSProperties
      }
    >
      {/* 2 cánh cửa sơn mài tối tách sang trái & phải khi mở khóa */}
      <div className="home-intro-door home-intro-door--left" aria-hidden="true">
        <div className="home-intro-aurora home-intro-aurora--left" />
      </div>
      <div
        className="home-intro-door home-intro-door--right"
        aria-hidden="true"
      >
        <div className="home-intro-aurora home-intro-aurora--right" />
      </div>

      {/* Bụi sáng vàng kim rất thưa trôi chậm */}
      <div className="home-intro-dust" aria-hidden="true">
        {DUST_MOTES.map((mote, i) => (
          <span
            key={i}
            className="home-intro-mote"
            style={
              {
                left: mote.x,
                top: mote.y,
                width: `${mote.size}px`,
                height: `${mote.size}px`,
                animationDelay: mote.delay,
                animationDuration: mote.dur,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* Khe sáng dọc chính giữa: mờ khi đóng, rạch sáng rực khi mở khóa */}
      <div className="home-intro-seam" aria-hidden="true" />

      {/* Trung tâm: Vòng mật mã đồng tâm + Ổ khóa Khiên KMA + Thanh gõ KMA OVERALL */}
      <div className="home-intro-core">
        <div className="home-intro-lock-wrap">
          <div className="home-intro-glow" aria-hidden="true" />
          <div className="home-intro-pulse home-intro-pulse--a" aria-hidden="true" />
          <div className="home-intro-pulse home-intro-pulse--b" aria-hidden="true" />

          {/* 3 vòng mật mã đồng tâm xoay chậm & nhích nấc theo từng ký tự */}
          <svg
            className="home-intro-rings"
            viewBox="0 0 320 320"
            aria-hidden="true"
          >
            <g className="home-intro-ring home-intro-ring--outer">
              <circle
                cx="160"
                cy="160"
                r="146"
                fill="none"
                stroke="rgba(233, 196, 106, 0.24)"
                strokeWidth="1"
                strokeDasharray="3 9"
              />
              <circle
                cx="160"
                cy="160"
                r="138"
                fill="none"
                stroke="rgba(233, 196, 106, 0.12)"
                strokeWidth="1"
              />
            </g>

            <g className="home-intro-ring home-intro-ring--mid">
              <circle
                cx="160"
                cy="160"
                r="118"
                fill="none"
                stroke="rgba(233, 196, 106, 0.34)"
                strokeWidth="1.2"
                strokeDasharray="18 10 4 10"
              />
              <path
                d="M160 36 V46 M160 274 V284 M36 160 H46 M274 160 H284"
                stroke="rgba(243, 220, 162, 0.65)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>

            <g className="home-intro-ring home-intro-ring--inner">
              <circle
                cx="160"
                cy="160"
                r="96"
                fill="none"
                stroke="rgba(193, 39, 45, 0.45)"
                strokeWidth="1.2"
                strokeDasharray="6 6"
              />
            </g>
          </svg>

          {/* Ổ khóa Khiên KMA (Logo trường cách điệu) */}
          <svg
            className="home-intro-lock-svg"
            viewBox="0 0 140 176"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="kmaLockGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff4d2" />
                <stop offset="50%" stopColor="#e9c46a" />
                <stop offset="100%" stopColor="#a67727" />
              </linearGradient>
              <linearGradient id="kmaLockCrimson" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#c42228" />
                <stop offset="100%" stopColor="#650b10" />
              </linearGradient>
            </defs>

            {/* Càng khóa kim loại vàng (bật nhấc lên & xoay mở ở Hồi 3) */}
            <path
              className="home-intro-shackle"
              d="M44 62 V38 C44 21 56 10 70 10 C84 10 96 21 96 38 V62"
              fill="none"
              stroke="url(#kmaLockGold)"
              strokeWidth="8"
              strokeLinecap="round"
            />

            {/* Thân ổ khóa dáng Khiên KMA */}
            <path
              className="home-intro-shield"
              d="M70 48 L118 62 V102 C118 134 96 156 70 166 C44 156 22 134 22 102 V62 Z"
              fill="url(#kmaLockCrimson)"
              stroke="url(#kmaLockGold)"
              strokeWidth="3.2"
            />
            <path
              d="M70 56 L110 68 V101 C110 128 91 147 70 156 C49 147 30 128 30 101 V68 Z"
              fill="none"
              stroke="rgba(255, 240, 196, 0.48)"
              strokeWidth="1.2"
            />

            {/* Ngôi sao vàng 5 cánh + tia lấp lánh 4 cánh khi mở khóa */}
            <g className="home-intro-star-group">
              <polygon
                points="70,63 72.4,69.8 79.6,69.8 73.8,74 76,80.8 70,76.6 64,80.8 66.2,74 60.4,69.8 67.6,69.8"
                fill="url(#kmaLockGold)"
              />
              <path
                className="home-intro-star-flare"
                d="M70 52 L71.4 70.6 L90 72 L71.4 73.4 L70 92 L68.6 73.4 L50 72 L68.6 70.6 Z"
                fill="#fff8e1"
              />
            </g>

            {/* Cuốn sách mở ở trung tâm */}
            <path
              d="M42 96 C52 92 61 93 70 98 C79 93 88 92 98 96 V128 C88 124 79 125 70 130 C61 125 52 124 42 128 Z"
              fill="rgba(255, 250, 240, 0.95)"
              stroke="url(#kmaLockGold)"
              strokeWidth="1.5"
            />
            <path
              d="M70 98 V130"
              stroke="rgba(139, 18, 24, 0.35)"
              strokeWidth="1.2"
            />

            {/* Chiếc chìa khóa cổ điển: xoay 90° & lóe vàng khi mở khóa */}
            <g className="home-intro-key">
              <circle
                cx="70"
                cy="92"
                r="7.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                d="M70 99.5 V125 M70 116 H77 M70 122 H75.5"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </div>

        {/* Thanh nhập mật mã "KMA OVERALL" với hiệu ứng từng ký tự mượt */}
        <div className="home-intro-passbox" aria-live="polite">
          <div className="home-intro-pass-field">
            <span className="home-intro-pass-text" aria-label={PASSCODE_TEXT}>
              {PASSCODE_CHARS.slice(0, typedCount).map((ch, idx) => (
                <span
                  key={idx}
                  className={`home-intro-char${ch === " " ? " is-space" : ""}`}
                >
                  {ch === " " ? "\u00A0" : ch}
                </span>
              ))}
            </span>
            {phase === "typing" && (
              <span className="home-intro-caret" aria-hidden="true" />
            )}
          </div>
          <div className="home-intro-pass-status">
            {phase === "unlock" || phase === "open"
              ? "ĐÃ MỞ KHÓA • CHÀO MỪNG ĐẾN VỚI KMA OVERALL"
              : phase === "typing"
                ? "ĐANG NHẬP KHÓA TRUY CẬP..."
                : "HỌC VIỆN KỸ THUẬT MẬT MÃ"}
          </div>
        </div>
      </div>

      {/* Nút Bỏ qua rõ nét, luôn sẵn sàng */}
      <button type="button" className="home-intro-skip" onClick={onFinish}>
        Bỏ qua →
      </button>
    </div>
  );
}
