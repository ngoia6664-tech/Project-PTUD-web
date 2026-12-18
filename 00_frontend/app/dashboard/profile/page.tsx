"use client";

import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import ProfileForm from "@/components/dashboard/ProfileForm";
import { DataSkeleton, ErrorState } from "@/components/ui/DataStates";
import { fetchProfile, type ProfileUser } from "@/lib/profileApi";
import "@/components/dashboard/library-pixel.css";
import "@/components/dashboard/profile-pixel.css";

/**
 * Trang Hồ sơ cá nhân (/dashboard/profile):
 * dữ liệu lấy thật từ GET /auth/me; sửa tên/sđt và đổi mật khẩu nằm trong ProfileForm.
 */
export default function DashboardProfilePage() {
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    fetchProfile()
      .then((u) => {
        if (!active) return;
        setUser(u);
        setError("");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Không thể tải hồ sơ.");
      });
    return () => { active = false; };
  }, [reloadTick]);

  function reload() {
    setError("");
    setReloadTick((tick) => tick + 1);
  }

  return (
    <>
      <DashboardPageHeader
        icon={UserRound}
        scene="card"
        back={{ href: "/dashboard", label: "Tổng quan" }}
        title="Hồ sơ"
        titleHighlight="cá nhân"
        description={`${user ? `${user.full_name} • ` : ""}Quản lý thông tin liên hệ, mật khẩu và liên kết Google.`}
        meta={
          user && (
            <>
              <span className="dash-header-stat"><strong>{user.student_code}</strong></span>
              <span className="dash-header-stat">Lớp <strong>{user.class_name}</strong></span>
            </>
          )
        }
      />

      <main className="dash-main pg-profile">
        {user ? (
          <ProfileForm
            user={user}
            onUserChange={setUser}
            onReloadProfile={reload}
          />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (
          <DataSkeleton variant="cards" count={3} />
        )}
      </main>
    </>
  );
}
