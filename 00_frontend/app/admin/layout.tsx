import type { Metadata } from "next";
import { Be_Vietnam_Pro, Lora } from "next/font/google";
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
 * TODO: bảo vệ route theo vai trò (chỉ cho phép tài khoản có role === "admin"
 *       truy cập; nếu chưa đăng nhập hoặc là sinh viên thì chuyển hướng về /login hoặc /dashboard).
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
    <>
      {/* Áp trạng thái thu gọn sidebar trước khi vẽ để không nháy sai trạng thái khi tải lại */}
      <script
        id="kma-admin-sidebar-init"
        dangerouslySetInnerHTML={{
          __html: `try{var s=localStorage.getItem("kma-sidebar-admin");var c=s==="1"||(s!=="0"&&matchMedia("(min-width: 1024px) and (max-width: 1279px)").matches);document.documentElement.dataset.adminSidebar=c?"collapsed":"expanded"}catch(e){}`,
        }}
      />
      <AdminShell
        fontClassName={`${beVietnamPro.variable} ${lora.variable}`}
      >
        {children}
      </AdminShell>
    </>
  );
}
