"use client";

import { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import { CLASS_NOTICE_LABELS, getMyClassNotices, type ClassNotice } from "@/lib/classNoticeApi";
import "./class-notice.css";

const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

// "2026-12-21" -> "Thứ Hai 21/12" (tính theo UTC để không lệch múi giờ)
function formatDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}

function describe(n: ClassNotice) {
  const parts = [formatDay(n.notice_date), n.subject_name];
  if (n.notice_type === "cancel") parts.push("Nghỉ học");
  else parts.push(`${CLASS_NOTICE_LABELS[n.notice_type]} → ${n.room ?? ""}`.trim());
  if (n.start_period !== null) parts.push(`Tiết ${n.start_period}–${n.end_period}`);
  return parts.join(" · ");
}

/** Thông báo nghỉ / đổi phòng / học bù của lớp sinh viên. Không có hoặc lỗi thì không hiện gì. */
export default function ClassNoticeBanner() {
  const [notices, setNotices] = useState<ClassNotice[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    getMyClassNotices(controller.signal)
      .then(setNotices)
      .catch(() => {}); // lỗi thì im lặng, không chặn trang lịch
    return () => controller.abort();
  }, []);

  if (notices.length === 0) return null;
  return (
    <section className="cn-banner" aria-label="Thông báo của lớp">
      <h2 className="cn-title">
        <Megaphone size={16} aria-hidden="true" />
        Thông báo của lớp
      </h2>
      <ul className="cn-list">
        {notices.map((n) => (
          <li key={n.id} className="cn-item">
            <span className={`cn-chip cn-chip--${n.notice_type}`}>{CLASS_NOTICE_LABELS[n.notice_type]}</span>
            <span className="cn-text">{describe(n)}</span>
            {n.note && <span className="cn-note">{n.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
