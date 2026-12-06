"use client";

import { useEffect, useRef, useState } from "react";

/* Cửa sổ terminal nhỏ ở cột trái: chờ nhập K M A, khi runKey tăng thì "giải mã" từng dòng rồi tự về chờ. */
export const KMA_LINES = [
  "> input: K M A",
  "> cipher: Caesar +3",
  "> K→N  M→P  A→D",
  "> output: NPD",
  "> decrypt ... [OK]",
  "> KMA OVERALL ✓",
];
export const LOGIN_LINES = ["> xác thực... [OK]", "> mở cổng KMA ✓"];
export type TermRun = { id: number; lines: string[]; charMs?: number; holdMs?: number };

function Line({ text }: { text: string }) {
  if (text.endsWith("✓")) return <span className="kma-term-final">{text}</span>;
  const i = text.indexOf("[OK]");
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className="kma-term-ok">[OK]</span>
    </>
  );
}

export default function AuthTerminal({ run }: { run: TermRun | null }) {
  const [done, setDone] = useState<string[]>([]);
  const [partial, setPartial] = useState("");
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const clear = () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
    clear();
    if (!run) return;
    const { lines: LINES, charMs = 24, holdMs: HOLD_MS = 3600 } = run;
    const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
    const reset = () => {
      setDone([]);
      setPartial("");
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      later(() => setDone(LINES), 0);
      later(reset, HOLD_MS);
      return clear;
    }
    const typeLine = (li: number) => {
      if (li >= LINES.length) {
        setPartial("");
        later(reset, HOLD_MS);
        return;
      }
      let c = 0;
      const step = () => {
        c++;
        if (c <= LINES[li].length) {
          setPartial(LINES[li].slice(0, c));
          later(step, charMs);
        } else {
          setDone(LINES.slice(0, li + 1));
          setPartial("");
          later(() => typeLine(li + 1), 220);
        }
      };
      step();
    };
    later(() => {
      setDone([]);
      typeLine(0);
    }, 0);
    return clear;
  }, [run]);

  const idle = done.length === 0 && !partial;
  return (
    <div className="kma-term-slot">
    <div className={`kma-term ${idle ? "" : "is-open"}`} role="log" aria-live="polite" aria-label="Minh họa giải mã KMA">
      <div className="kma-term-bar" aria-hidden="true">
        <i /><i /><i />
        <span>kma-cipher</span>
      </div>
      <pre className="kma-term-body">
        {idle && (
          <>
            {"> chờ nhập K M A"}
            <span className="kma-term-cur" aria-hidden="true">_</span>
          </>
        )}
        {done.map((l, i) => (
          <span key={i} className="kma-term-line">
            <Line text={l} />
          </span>
        ))}
        {partial && (
          <span className="kma-term-line" aria-hidden="true">
            {partial}
            <span className="kma-term-cur">_</span>
          </span>
        )}
      </pre>
    </div>
    </div>
  );
}
