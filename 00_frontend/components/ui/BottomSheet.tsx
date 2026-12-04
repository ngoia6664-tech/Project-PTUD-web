"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import "./mobile-ui.css";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export default function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    const previousFocus = document.activeElement;
    const scrollY = window.scrollY;
    const body = document.body;
    const previousStyles = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
    };

    dialog.showModal();
    // Fixed positioning also locks the page behind the sheet on mobile Safari.
    Object.assign(body.style, { overflow: "hidden", position: "fixed", top: `-${scrollY}px`, width: "100%" });

    return () => {
      dialog.close();
      Object.assign(body.style, previousStyles);
      window.scrollTo({ top: scrollY, behavior: "instant" });
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="kma-bottom-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
          onClose();
        }
      }}
    >
      <span className="kma-bottom-sheet-handle" aria-hidden="true" />
      <header className="kma-bottom-sheet-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="kma-mobile-control kma-bottom-sheet-close" onClick={onClose} aria-label="Đóng bảng">
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      <div className="kma-bottom-sheet-body">{children}</div>
    </dialog>
  );
}
