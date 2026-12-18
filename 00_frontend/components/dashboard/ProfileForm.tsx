"use client";

import { foxyReact } from "@/lib/foxyReact";
import { useEffect, useState } from "react";
import { KeyRound, Link2, RefreshCw, Save, UserCheck } from "lucide-react";
import BottomSheet from "@/components/ui/BottomSheet";
import { setAuthToken } from "@/lib/api";
import { semesterFromAdmissionYear } from "@/lib/mock/dashboard";
import {
  changePassword,
  fetchProfile,
  saveProfile,
  type ProfileUser,
} from "@/lib/profileApi";
import {
  consumeQldtSyncWarning,
  formatQldtError,
  loginWithQldt,
  QLDT_SYNC_WARNING_MESSAGE,
} from "@/lib/qldtAuthApi";

/**
 * Giao diện Hồ sơ cá nhân gồm 3 khối:
 * 1. Thông tin sinh viên: chỉ sửa được họ tên + số điện thoại (PUT /auth/profile)
 * 2. Đổi mật khẩu (PUT /auth/password)
 * 3. Liên kết Google: backend chưa hỗ trợ nên nút bị khóa
 */

const MAJOR_LABELS: Record<string, string> = {
  CNTT: "Công nghệ thông tin",
  ATTT: "An toàn thông tin",
  DTVT: "Điện tử viễn thông",
};

interface ProfileFormProps {
  user: ProfileUser;
  onUserChange: (user: ProfileUser) => void;
  onReloadProfile?: () => void;
}

type Notice = { type: "ok" | "error"; text: string };

/** Định dạng thời điểm đồng bộ cuối cùng sang ngày giờ Việt Nam. */
function formatSyncDateTime(iso?: string | null): string {
  if (!iso) return "Chưa có dữ liệu";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Chưa có dữ liệu";
  return parsed.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
}

/** Chuyển mã trạng thái đồng bộ sang nhãn tiếng Việt dễ đọc. */
function formatSyncStatusLabel(status?: string | null): string {
  if (!status) return "Chưa đồng bộ";
  if (status === "ok") return "Thành công";
  return `Lỗi: ${status}`;
}

export default function ProfileForm({
  user,
  onUserChange,
  onReloadProfile,
}: ProfileFormProps) {
  const isQldtAccount = user.auth_provider === "qldt";

  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState<Notice | null>(() => {
    const warning = consumeQldtSyncWarning();
    return warning ? { type: "error", text: warning } : null;
  });
  const [saving, setSaving] = useState(false);

  // Trạng thái BottomSheet "Đồng bộ lại" cho tài khoản qldt
  const [syncSheetOpen, setSyncSheetOpen] = useState(false);
  const [syncPassword, setSyncPassword] = useState("");
  const [syncingQldt, setSyncingQldt] = useState(false);
  const [syncError, setSyncError] = useState("");

  const savedName = user.full_name.trim();
  const initials = savedName
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const majorName = MAJOR_LABELS[user.major.trim().toUpperCase()] ?? user.major;
  // Tính sau khi mount: new Date() khi prerender làm lệch HTML và bị Next chặn.
  const [level, setLevel] = useState<number | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setLevel(semesterFromAdmissionYear(user.admission_year)), 0);
    return () => window.clearTimeout(t);
  }, [user.admission_year]);

  // Thành công tự tắt sau 3,2 giây; lỗi giữ nguyên đến lần gửi tiếp theo
  useEffect(() => {
    if (notice?.type !== "ok") return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const updated = await saveProfile(fullName.trim(), phone.trim());
      onUserChange(updated);
      setFullName(updated.full_name);
      setPhone(updated.phone ?? "");
      setNotice({ type: "ok", text: "Đã lưu thông tin cá nhân." });
      foxyReact("saved", "Đã lưu hồ sơ!");
    } catch (err) {
      setNotice({ type: "error", text: err instanceof Error ? err.message : "Không lưu được hồ sơ." });
      foxyReact("error", "Chưa lưu được hồ sơ.");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const problem =
      !currentPassword || !newPassword
        ? "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới."
        : newPassword.length < 8
          ? "Mật khẩu mới phải có ít nhất 8 ký tự."
          : newPassword !== confirmPassword
            ? "Xác nhận mật khẩu mới chưa khớp."
            : "";
    if (problem) {
      setNotice({ type: "error", text: problem });
      foxyReact("error", "Kiểm tra lại mật khẩu nhé.");
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice({ type: "ok", text: "Đã đổi mật khẩu." });
      foxyReact("success", "Đã đổi mật khẩu!");
    } catch (err) {
      setNotice({ type: "error", text: err instanceof Error ? err.message : "Không đổi được mật khẩu." });
      foxyReact("error", "Chưa đổi được mật khẩu.");
    } finally {
      setSaving(false);
    }
  }

  function handleCloseSyncSheet() {
    if (syncingQldt) return;
    setSyncSheetOpen(false);
    setSyncPassword("");
    setSyncError("");
  }

  async function handleResyncQldt(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (syncingQldt) return;
    setSyncError("");

    if (!syncPassword) {
      setSyncError("Vui lòng nhập mật khẩu qldt.");
      return;
    }

    // Lưu tạm vào biến cục bộ và xóa ngay mật khẩu khỏi state
    const passwordToSend = syncPassword;
    setSyncPassword("");
    setSyncingQldt(true);

    try {
      const res = await loginWithQldt(user.student_code, passwordToSend, true);
      if (!res?.token) {
        setSyncError("Phản hồi đồng bộ từ máy chủ không hợp lệ.");
        return;
      }

      setAuthToken(res.token);

      try {
        const freshUser = await fetchProfile();
        onUserChange(freshUser);
        setFullName(freshUser.full_name);
        setPhone(freshUser.phone ?? "");
      } catch {
        onReloadProfile?.();
      }

      setSyncSheetOpen(false);
      setSyncError("");

      if (res.sync?.ok === false) {
        setNotice({ type: "error", text: QLDT_SYNC_WARNING_MESSAGE });
        foxyReact("error", "Chưa đồng bộ được dữ liệu từ trường.");
      } else {
        const sessionsCount = res.counts?.sessions ?? 0;
        const coursesCount = res.counts?.courses ?? 0;
        setNotice({
          type: "ok",
          text: `Đã đồng bộ thành công: ${sessionsCount} buổi học, ${coursesCount} môn học.` +
            (res.counts?.manualConflicts ? ` Có ${res.counts.manualConflicts} buổi nhập tay trùng lịch trường, hãy sửa hoặc xóa.` : ""),
        });
        foxyReact("success", "Đã đồng bộ dữ liệu qldt!");
      }
    } catch (err) {
      setSyncError(formatQldtError(err));
      foxyReact("error", "Chưa đồng bộ được dữ liệu.");
    } finally {
      setSyncingQldt(false);
    }
  }

  return (
    <div className="dash-stack">
      {notice && (
        <div
          className="dash-toast"
          role={notice.type === "error" ? "alert" : "status"}
          style={notice.type === "error" ? { color: "var(--text-danger)", borderColor: "var(--border-danger)" } : undefined}
        >
          {notice.text}
        </div>
      )}

      <div className="dash-profile-grid">
        <section className="profile-id-card" aria-labelledby="profile-id-title">
          <div className="profile-id-band">
            <span className="profile-id-shield" aria-hidden="true">KMA</span>
            <div>
              <span className="profile-id-academy">Học viện Kỹ thuật Mật mã</span>
              <h2 id="profile-id-title">Thẻ sinh viên</h2>
            </div>
          </div>
          <div className="profile-id-body">
            <div className="profile-id-portrait">
              <div className="profile-id-avatar" aria-hidden="true">{initials}</div>
              <span className="profile-level-badge" aria-label={level ? `Học kỳ ${level}` : "Chưa có thông tin học kỳ"}>
                Lv.{level ?? "?"}
              </span>
            </div>
            {savedName && <p className="profile-id-name">{savedName}</p>}
            <p className="profile-id-code">{user.student_code}</p>
            <dl className="profile-id-facts">
              {user.class_name && <div><dt>Lớp</dt><dd>{user.class_name}</dd></div>}
              {majorName && <div><dt>Ngành đào tạo</dt><dd>{majorName}</dd></div>}
              <div><dt>Năm nhập học</dt><dd className="profile-id-year">{user.admission_year}</dd></div>
            </dl>
          </div>
        </section>

        {/* Thông tin sinh viên: chỉ họ tên + số điện thoại được sửa */}
        <form className="dash-card dash-stack profile-details" onSubmit={handleSaveProfile}>
          <div className="dash-card-head" style={{ marginBottom: 0 }}>
            <h2 className="dash-card-title">
              <UserCheck size={19} />
              Thông tin sinh viên
            </h2>
            <span className="dash-badge dash-badge--crimson-soft profile-student-code">
              {user.student_code}
            </span>
          </div>

          <div className="dash-form-grid">
            <label className="dash-field">
              <span className="dash-label">Họ và tên</span>
              <input
                type="text"
                className="dash-input"
                value={fullName}
                minLength={2}
                maxLength={100}
                autoComplete="name"
                required
                onChange={(e) => setFullName(e.target.value)}
              />
            </label>

            <label className="dash-field">
              <span className="dash-label">Mã sinh viên</span>
              <input type="text" className="dash-input" value={user.student_code} disabled />
            </label>

            <label className="dash-field">
              <span className="dash-label">Email học viện</span>
              <input type="email" className="dash-input" value={user.email} disabled />
            </label>

            <label className="dash-field">
              <span className="dash-label">Số điện thoại</span>
              <input
                type="tel"
                className="dash-input"
                value={phone}
                maxLength={11}
                autoComplete="tel"
                inputMode="numeric"
                placeholder="Ví dụ 0912345678"
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>

            <label className="dash-field">
              <span className="dash-label">Ngành đào tạo</span>
              <input type="text" className="dash-input" value={majorName} disabled />
            </label>

            <label className="dash-field">
              <span className="dash-label">Lớp</span>
              <input type="text" className="dash-input" value={user.class_name} disabled />
            </label>
          </div>

          <div className="profile-form-actions">
            <button type="submit" className="dash-btn dash-btn--primary" disabled={saving}>
              <Save size={16} />
              Lưu thay đổi
            </button>
          </div>
        </form>

        {/* Đồng bộ qldt (nếu là tài khoản trường), Đổi mật khẩu & Liên kết Google */}
        <div className="dash-stack profile-security">
          {isQldtAccount && (
            <section
              className="dash-card dash-stack"
              style={{ gap: 12, gridColumn: "1 / -1" }}
              aria-labelledby="profile-qldt-sync-title"
            >
              <div className="dash-card-head" style={{ marginBottom: 0 }}>
                <h2 id="profile-qldt-sync-title" className="dash-card-title">
                  <RefreshCw size={19} aria-hidden="true" />
                  Đồng bộ tài khoản trường (qldt)
                </h2>
              </div>

              <div
                className="dash-upcoming-item"
                style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}
              >
                <div className="dash-stack" style={{ gap: 4 }}>
                  <strong>
                    Tài khoản trường (qldt) · Mã SV {user.student_code}
                  </strong>
                  <span style={{ color: "var(--text-sub)", fontSize: "0.86rem" }}>
                    Đồng bộ lần cuối: {formatSyncDateTime(user.last_synced_at)}
                  </span>
                  <span
                    style={{
                      color:
                        user.last_sync_status && user.last_sync_status !== "ok"
                          ? "var(--text-danger)"
                          : "var(--text-main)",
                      fontSize: "0.86rem",
                      fontWeight: 600,
                    }}
                  >
                    Trạng thái: {formatSyncStatusLabel(user.last_sync_status)}
                  </span>
                </div>

                <button
                  type="button"
                  className="dash-btn"
                  style={{ minHeight: 44 }}
                  onClick={() => {
                    setSyncError("");
                    setSyncPassword("");
                    setSyncSheetOpen(true);
                  }}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  Đồng bộ lại
                </button>
              </div>
            </section>
          )}

          {isQldtAccount ? (
            <section className="dash-card dash-stack" style={{ gap: 10 }}>
              <h2 className="dash-card-title">
                <KeyRound size={19} />
                Đổi mật khẩu
              </h2>
              <p style={{ margin: 0, color: "var(--text-sub)", fontSize: "0.9rem" }}>
                Mật khẩu do cổng qldt quản lý
              </p>
            </section>
          ) : (
            <form className="dash-card dash-stack" style={{ gap: 12 }} onSubmit={handleChangePassword}>
              <h2 className="dash-card-title">
                <KeyRound size={19} />
                Đổi mật khẩu
              </h2>

              <label className="dash-field">
                <span className="dash-label">Mật khẩu hiện tại</span>
                <input
                  type="password"
                  className="dash-input"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </label>

              <label className="dash-field">
                <span className="dash-label">Mật khẩu mới</span>
                <input
                  type="password"
                  className="dash-input"
                  autoComplete="new-password"
                  placeholder="Tối thiểu 8 ký tự"
                  maxLength={72}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </label>

              <label className="dash-field">
                <span className="dash-label">Nhập lại mật khẩu mới</span>
                <input
                  type="password"
                  className="dash-input"
                  autoComplete="new-password"
                  placeholder="Nhập lại mật khẩu mới"
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </label>

              <div className="profile-form-actions">
                <button type="submit" className="dash-btn dash-btn--sm" disabled={saving}>
                  Cập nhật mật khẩu
                </button>
              </div>
            </form>
          )}

          <section className="dash-card dash-stack" style={{ gap: 12 }}>
            <h2 className="dash-card-title">
              <Link2 size={19} />
              Tài khoản liên kết
            </h2>

            <div
              className="dash-upcoming-item"
              style={{ justifyContent: "space-between", flexWrap: "wrap" }}
            >
              <div>
                <strong style={{ display: "block" }}>Google Account</strong>
                <span className="profile-linked-description">Chưa hỗ trợ</span>
              </div>

              <button type="button" className="dash-btn dash-btn--sm" disabled>
                Liên kết Google
              </button>
            </div>
          </section>
        </div>
      </div>

      {isQldtAccount && (
        <BottomSheet
          open={syncSheetOpen}
          onClose={handleCloseSyncSheet}
          title="Đồng bộ lại dữ liệu từ qldt"
        >
          <form className="dash-stack" style={{ gap: 12 }} onSubmit={handleResyncQldt} noValidate>
            <p style={{ margin: 0, color: "var(--text-sub)", fontSize: "0.88rem" }}>
              Nhập mật khẩu cổng qldt cho mã sinh viên <strong>{user.student_code}</strong> để cập nhật lịch học và chương trình đào tạo. KMA Overall không lưu mật khẩu của bạn.
            </p>

            {syncError && (
              <div
                className="dash-toast"
                role="alert"
                style={{
                  color: "var(--text-danger)",
                  borderColor: "var(--border-danger)",
                }}
              >
                {syncError}
              </div>
            )}

            <label className="dash-field">
              <span className="dash-label">Mật khẩu qldt</span>
              <input
                type="password"
                className="dash-input"
                style={{ minHeight: 44 }}
                autoComplete="current-password"
                placeholder="Nhập mật khẩu cổng qldt"
                value={syncPassword}
                onChange={(e) => {
                  setSyncPassword(e.target.value);
                  if (syncError) setSyncError("");
                }}
                disabled={syncingQldt}
              />
            </label>

            {syncingQldt && (
              <div className="dash-toast" role="status">
                Đang đồng bộ dữ liệu từ trường, khoảng vài chục giây…
              </div>
            )}

            <div className="profile-form-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button
                type="button"
                className="dash-btn"
                style={{ minHeight: 44 }}
                onClick={handleCloseSyncSheet}
                disabled={syncingQldt}
              >
                Đóng
              </button>
              <button
                type="submit"
                className="dash-btn dash-btn--primary"
                style={{ minHeight: 44 }}
                disabled={syncingQldt}
              >
                <RefreshCw size={16} aria-hidden="true" />
                {syncingQldt ? "Đang đồng bộ…" : "Đồng bộ lại"}
              </button>
            </div>
          </form>
        </BottomSheet>
      )}
    </div>
  );
}
