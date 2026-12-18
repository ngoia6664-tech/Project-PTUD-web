"use client";

import { foxyReact } from "@/lib/foxyReact";
import { useEffect, useState } from "react";
import { KeyRound, Link2, Save, UserCheck } from "lucide-react";
import { semesterFromAdmissionYear } from "@/lib/mock/dashboard";
import { changePassword, saveProfile, type ProfileUser } from "@/lib/profileApi";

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
}

type Notice = { type: "ok" | "error"; text: string };

export default function ProfileForm({ user, onUserChange }: ProfileFormProps) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(false);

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

        {/* Đổi mật khẩu & Liên kết Google */}
        <div className="dash-stack profile-security">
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
    </div>
  );
}
