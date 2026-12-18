"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import BottomSheet from "./BottomSheet";
import "./kma-select.css";

export interface KmaSelectOption<T extends string> {
  value: T;
  label: string;
  current?: boolean;
}

interface KmaSelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly KmaSelectOption<T>[];
  ariaLabel: string;
  id?: string;
  required?: boolean;
  invalid?: boolean;
  className?: string;
  disabled?: boolean;
}

function subscribeToMobile(onChange: () => void) {
  const media = window.matchMedia("(max-width: 767px)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
const getMobile = () => window.matchMedia("(max-width: 767px)").matches;

export default function KmaSelect<T extends string>({
  value, onChange, options, ariaLabel, id, required, invalid, className = "", disabled = false,
}: KmaSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const isMobile = useSyncExternalStore(subscribeToMobile, getMobile, () => false);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const active = Math.min(activeIndex, options.length - 1);

  function close(restoreFocus = true) {
    setOpen(false);
    // Wait for the popover/dialog to close before restoring focus outside it.
    if (restoreFocus) window.requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  }

  function show(fromEnd = false) {
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : fromEnd ? options.length - 1 : 0);
    setOpen(true);
  }

  function choose(index: number) {
    if (!options[index]) return;
    onChange(options[index].value);
    close();
  }

  function handleListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "ArrowDown":
        setActiveIndex((active + 1) % options.length);
        break;
      case "ArrowUp":
        setActiveIndex((active - 1 + options.length) % options.length);
        break;
      case "Home": setActiveIndex(0); break;
      case "End": setActiveIndex(options.length - 1); break;
      case "Enter":
      case " ": choose(active); break;
      case "Escape": close(); break;
      case "Tab":
        if (!isMobile) {
          // Để trình duyệt chuyển Tab từ nút chọn, không kéo tiêu điểm về sau đó.
          triggerRef.current?.focus({ preventScroll: true });
          close(false);
        }
        return;
      default: return;
    }
    event.preventDefault();
    // Escape closes this list first when it is inside the library filter dialog.
    event.stopPropagation();
  }

  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const trigger = triggerRef.current;
    if (!list || !trigger) return;

    function placeList() {
      if (isMobile || !list || !trigger) return;
      const bounds = trigger.getBoundingClientRect();
      const below = window.innerHeight - bounds.bottom - 12;
      const above = bounds.top - 12;
      const placeAbove = below < 180 && above > below;
      const height = Math.min(280, Math.max(44, placeAbove ? above : below));
      const width = Math.min(Math.max(bounds.width, 220), window.innerWidth - 24);
      Object.assign(list.style, {
        width: `${width}px`, maxHeight: `${height}px`,
        left: `${Math.max(12, Math.min(bounds.left, window.innerWidth - width - 12))}px`,
        top: placeAbove ? "auto" : `${bounds.bottom + 6}px`,
        bottom: placeAbove ? `${window.innerHeight - bounds.top + 6}px` : "auto",
      });
    }

    // The top layer avoids clipping by cards and stays usable inside a modal sheet.
    if (!isMobile) {
      placeList();
      list.showPopover();
    }
    const frame = window.requestAnimationFrame(() => list.focus({ preventScroll: true }));
    function handleOutside(event: PointerEvent) {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !list?.contains(target)) setOpen(false);
    }
    document.addEventListener("pointerdown", handleOutside);
    window.addEventListener("resize", placeList);
    window.addEventListener("scroll", placeList, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", handleOutside);
      window.removeEventListener("resize", placeList);
      window.removeEventListener("scroll", placeList, true);
      if (!isMobile && list.matches(":popover-open")) list.hidePopover();
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [open, active, isMobile]);

  const listbox = (
    <div ref={listRef} id={listId} className="kma-select-list" role="listbox"
      popover={isMobile ? undefined : "manual"} tabIndex={0} aria-label={ariaLabel}
      aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
      onKeyDown={handleListKeyDown}>
      {options.map((option, index) => (
        <div key={option.value} id={`${listId}-${index}`} role="option"
          aria-selected={option.value === value} aria-current={option.current ? "date" : undefined}
          className="kma-select-option" data-index={index} data-active={index === active}
          onPointerMove={() => setActiveIndex(index)}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => choose(index)}>
          <span>{option.label}</span>
          {option.value === value && <Check size={16} aria-hidden="true" />}
        </div>
      ))}
    </div>
  );

  return (
    <div ref={rootRef} className={`kma-select ${className}`.trim()}
      onBlur={(event) => {
        if (!isMobile && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}>
      <button ref={triggerRef} id={id} type="button" className="kma-select-trigger"
        role="combobox" aria-label={ariaLabel} aria-haspopup="listbox"
        aria-required={required} aria-invalid={invalid}
        aria-expanded={open} aria-controls={open ? listId : undefined}
        disabled={disabled || options.length === 0}
        onClick={() => open ? close() : show()}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
            event.preventDefault();
            show(event.key === "ArrowUp" || event.key === "End");
            if (event.key === "Home") setActiveIndex(0);
            if (event.key === "End") setActiveIndex(options.length - 1);
          }
        }}>
        <span>{options[selectedIndex]?.label ?? "Chọn một mục"}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {isMobile ? (
        <BottomSheet open={open} onClose={close} title={ariaLabel}>
          {open && listbox}
        </BottomSheet>
      ) : open && listbox}
    </div>
  );
}
