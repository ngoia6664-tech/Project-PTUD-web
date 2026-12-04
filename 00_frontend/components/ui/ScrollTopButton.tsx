"use client";

import { useSyncExternalStore } from "react";
import { ArrowUp } from "lucide-react";
import "./mobile-ui.css";

function subscribeToScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}

const isPastThreshold = () => window.scrollY > 600;
const serverSnapshot = () => false;

export default function ScrollTopButton() {
  const visible = useSyncExternalStore(subscribeToScroll, isPastThreshold, serverSnapshot);
  if (!visible) return null;

  return (
    <button
      type="button"
      className="kma-mobile-control kma-scroll-top"
      onClick={() => window.scrollTo({
        top: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      })}
    >
      <ArrowUp size={18} aria-hidden="true" />
      Lên đầu trang
    </button>
  );
}
