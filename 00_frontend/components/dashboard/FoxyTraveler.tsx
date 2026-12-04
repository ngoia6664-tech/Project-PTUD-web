"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

export type TravelerState = "idle" | "reading" | "hurry" | "sleeping" | "finished";

function subscribeToMotion(onChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface FoxyTravelerProps {
  state: TravelerState;
  target: number;
  stopCount: number;
  speech: string;
  active: boolean;
  visible: boolean;
  destinationKey: string;
}

export default function FoxyTraveler({ state, target, stopCount, speech, active, visible, destinationKey }: FoxyTravelerProps) {
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [settledAt, setSettledAt] = useState(destinationKey);
  const [watchFor, setWatchFor] = useState<TravelerState | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const reduced = useSyncExternalStore(subscribeToMotion, prefersReducedMotion, () => true);
  const watching = watchFor === state;
  const moving = !reduced && settledAt !== destinationKey;
  const row = Math.max(0, Math.min(target, Math.max(0, stopCount - 1)));

  useEffect(() => () => { if (bubbleTimer.current) clearTimeout(bubbleTimer.current); }, []);

  useEffect(() => {
    if (!active || !visible || reduced || !moving) return;
    const timer = setTimeout(() => setSettledAt(destinationKey), 300);
    return () => clearTimeout(timer);
  }, [active, visible, reduced, moving, destinationKey]);

  useEffect(() => {
    if (!active || !visible || reduced || moving || (state !== "idle" && state !== "hurry")) return;
    const delay = watching ? 1200 : state === "hurry" ? 6800 : 18_000 + Math.random() * 12_000;
    const timer = setTimeout(() => setWatchFor(watching ? null : state), delay);
    return () => clearTimeout(timer);
  }, [active, visible, reduced, moving, state, watching]);

  const pose = reduced ? "idle" : moving ? "hurry" : watching && (state === "idle" || state === "hurry") ? "watch"
    : state === "reading" || state === "finished" ? "flag" : state;

  function speak() {
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    setSpeaking(true);
    bubbleTimer.current = setTimeout(() => setSpeaking(false), 3000);
  }

  return (
    <div className="sh-foxy" data-active={active && visible} hidden={!visible}>
      <button type="button" className="sh-foxy-button" aria-label="Foxy" aria-expanded={speaking}
        onClick={speak} style={{ transform: `translateY(${row * 42}px)` }}>
        <span className={`sh-foxy-sprite sh-foxy-sprite--${pose}`} aria-hidden="true" />
        {!reduced && state === "sleeping" && <span className="sh-foxy-snooze" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>}
      </button>
      {speaking && <span role="status" className="sh-foxy-bubble"
        style={{ top: Math.min(72, Math.max(4, row * 42 - 4)) }}>{speech}</span>}
    </div>
  );
}

