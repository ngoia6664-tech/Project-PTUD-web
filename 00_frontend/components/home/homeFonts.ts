import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";

// Home dùng đậm 800/900 (layout gốc chỉ nạp tới 700), nên khai báo font riêng cho trang này.
export const homeSans = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700", "800", "900"],
  variable: "--font-home-sans",
  display: "swap",
});

export const homeMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
  variable: "--font-home-mono",
  display: "swap",
});
