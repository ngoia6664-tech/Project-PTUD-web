import { UserRound } from "lucide-react";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import ProfileForm from "@/components/dashboard/ProfileForm";
import { MOCK_USER_RESPONSE } from "@/lib/mock/dashboard";
import "@/components/dashboard/library-pixel.css";
import "@/components/dashboard/profile-pixel.css";

/**
 * Trang Hồ sơ cá nhân (/dashboard/profile) theo đặc tả A8:
 * Page header gọn (Q1) + thông tin sinh viên, đổi mật khẩu và liên kết Google.
 */
export default function DashboardProfilePage() {
  const user = MOCK_USER_RESPONSE.data;

  return (
    <>
      <DashboardPageHeader
        icon={UserRound}
        scene="card"
        back={{ href: "/dashboard", label: "Tổng quan" }}
        title="Hồ sơ"
        titleHighlight="cá nhân"
        description={`${user.fullName} • Quản lý thông tin liên hệ, mật khẩu và liên kết Google.`}
        meta={
          <>
            <span className="dash-header-stat"><strong>{user.studentCode}</strong></span>
            <span className="dash-header-stat">Lớp <strong>{user.className}</strong></span>
            <span className="dash-header-stat">{user.cohort}</span>
          </>
        }
      />

      <main className="dash-main pg-profile">
        <ProfileForm initialUser={user} />
      </main>
    </>
  );
}
