"use client";

import { Plus } from "lucide-react";
import "./mobile-ui.css";

export interface FloatingActionButtonProps {
  label: string;
  onClick: () => void;
}

export default function FloatingActionButton({ label, onClick }: FloatingActionButtonProps) {
  return (
    <button type="button" className="kma-mobile-control kma-floating-action" onClick={onClick} aria-label={label} title={label}>
      <Plus size={26} aria-hidden="true" />
    </button>
  );
}
