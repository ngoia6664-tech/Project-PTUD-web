export type FoxyReactKind = "success" | "saved" | "stamp" | "levelup" | "error" | "welcome";
export interface FoxyReactDetail { kind: FoxyReactKind; message?: string }

/** Cho Foxy phản ứng: window.dispatchEvent(new CustomEvent("kma-foxy-react", { detail: { kind, message } })). */
export function foxyReact(kind: FoxyReactKind, message?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<FoxyReactDetail>("kma-foxy-react", { detail: { kind, message } }));
}
