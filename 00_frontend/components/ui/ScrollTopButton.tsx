"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import "./mobile-ui.css";

export default function ScrollTopButton() {
  const [visible, setVisible] = useState(false);
  const lastY = useRef(0);
  const idleTimer = useRef<number | null>(null);

  useEffect(() => {
    lastY.current = window.scrollY;
    const clearIdle = () => {
      if (idleTimer.current !== null) {
        window.clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
    };
    const onScroll = () => {
      const y = window.scrollY;
      const goingUp = y < lastY.current - 4;
      lastY.current = y;
      if (y > 600 && goingUp) {
        setVisible(true);
        clearIdle();
        idleTimer.current = window.setTimeout(() => setVisible(false), 2500);
      } else if (y <= 600 || !goingUp) {
        clearIdle();
        setVisible(false);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearIdle();
    };
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      className="kma-mobile-control kma-scroll-top"
      aria-label="Lên đầu trang"
      title="Lên đầu trang"
      onClick={() => window.scrollTo({
        top: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      })}
    >
      <ArrowUp size={18} aria-hidden="true" />
      <span className="kma-scroll-top-label">Lên đầu trang</span>
    </button>
  );
}
