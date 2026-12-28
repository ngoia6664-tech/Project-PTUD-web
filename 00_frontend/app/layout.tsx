import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono, Lora } from "next/font/google";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-kma-body",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
  variable: "--font-kma-display",
  display: "swap",
});

// Font số liệu/mã của dashboard (trước đây rơi về monospace hệ thống nên chữ nhòe).
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
  variable: "--font-kma-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KMA Overall — Cổng sinh viên Học viện Kỹ thuật Mật mã",
  description:
    "Nền tảng học tập, lịch học, tính GPA, thư viện tài liệu và tin tức dành cho sinh viên Học viện Kỹ thuật Mật mã (KMA).",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${lora.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        {/* Chỉ áp theme tối cho /dashboard, /admin và /battleground, chạy trước khi vẽ để không nháy khung sáng khi tải lại */}
        <script
          id="kma-theme-init"
          dangerouslySetInnerHTML={{ __html: `try{var p=location.pathname;if(p.indexOf("/dashboard")===0||p.indexOf("/admin")===0||p.indexOf("/battleground")===0){var t=localStorage.getItem("kma-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.setAttribute("data-theme","dark")}}catch(e){}` }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
