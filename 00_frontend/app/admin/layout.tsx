import type { Metadata } from "next";
import { Be_Vietnam_Pro, Lora } from "next/font/google";
import AdminAuthGuard from "@/components/admin/AdminAuthGuard";
import AdminShell from "@/components/admin/AdminShell";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-admin-body",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
  variable: "--font-admin-display",
  display: "swap",
});

/**
 * Layout riêng cho toàn bộ khu vực Quản trị (/admin/*).
 * Bảo vệ giao diện theo vai trò qua AdminAuthGuard (chỉ render khi GET /auth/me trả role === "admin");
 * phân quyền thật vẫn được backend kiểm tra bằng verifyToken + requireAdmin.
 */

export const metadata: Metadata = {
  title: "KMA Overall — Quản trị hệ thống",
  description:
    "Bảng điều khiển quản trị người dùng, tin tức, lịch học, môn học, thư viện và thang điểm KMA Overall",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminAuthGuard
      fontClassName={`${beVietnamPro.variable} ${lora.variable}`}
    >
      <AdminShell
        fontClassName={`${beVietnamPro.variable} ${lora.variable}`}
      >
        {children}
      </AdminShell>
    </AdminAuthGuard>
  );
}
