import type { LucideIcon } from "lucide-react";

/**
 * Đầu trang quản trị: ô icon có khung + tiêu đề serif lớn (h1), mô tả ngắn
 * và chỗ cho nút hành động chính bên phải (tối đa một nút đỏ mỗi màn hình).
 */
interface AdminPageHeadProps {
  icon: LucideIcon;
  title: string;
  desc?: string;
  children?: React.ReactNode;
}

export default function AdminPageHead({ icon: Icon, title, desc, children }: AdminPageHeadProps) {
  return (
    <div className="admin-page-head">
      <div className="admin-page-heading">
        <span className="admin-page-icon" aria-hidden="true">
          <Icon size={28} strokeWidth={2.2} />
        </span>
        <div className="admin-page-text">
          <h1 className="admin-page-title">{title}</h1>
          {desc && <p className="admin-page-desc">{desc}</p>}
        </div>
      </div>
      {children && <div className="admin-page-actions">{children}</div>}
    </div>
  );
}
