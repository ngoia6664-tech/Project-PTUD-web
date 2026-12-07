"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { homeMono, homeSans } from "./homeFonts";
import { initHome } from "./homeBehavior";
import "./home-neo.css";

/** Khung Home mới: mọi CSS nằm dưới .home-root; hành vi (cổng cuộn, Foxy, demo GPA...) gắn trong useEffect và dọn khi rời trang. */
export default function HomePage({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const html = document.documentElement;
    html.classList.add("home-page"); // cuộn mượt + thanh cuộn kiểu Home, gỡ khi unmount
    const stop = initHome(root);
    return () => {
      stop();
      html.classList.remove("home-page");
    };
  }, []);

  return (
    <div ref={rootRef} className={`home-root ${homeSans.variable} ${homeMono.variable}`}>
      {children}
    </div>
  );
}
