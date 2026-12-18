"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Image from "next/image";
import { Check, Flag } from "lucide-react";
import { fetchProfile } from "@/lib/profileApi";
import { academicTermOf, studentTermNumber, termLabel } from "@/lib/studentTerm";
import { toYmd } from "@/lib/studyData";
import "./student-journey.css";

const TOTAL_TERMS = 9;

/** Hành trình: dải Kỳ 1–9, Foxy đứng ở kỳ đang học (tính từ năm nhập học + hôm nay). */
export default function StudentJourney() {
  const [admissionYear, setAdmissionYear] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchProfile()
      .then((user) => !cancelled && setAdmissionYear(user.admission_year || null))
      .catch(() => {}); // không có hồ sơ thì ẩn cả khối
    return () => {
      cancelled = true;
    };
  }, []);

  if (!admissionYear) return null;

  const today = academicTermOf(toYmd(new Date()));
  // Học kỳ hè: vẫn tính là đang ở HK2 của năm học đó
  const current = studentTermNumber(admissionYear, today.hk === 3 ? { ...today, hk: 2 } : today);
  if (!current) return null;
  const shown = Math.min(current, TOTAL_TERMS);
  const remaining = Math.max(TOTAL_TERMS - current, 0);

  return (
    <section className="ov-box sj-card" aria-labelledby="sj-title">
      <div className="ov-panel-head">
        <div className="sj-head-left">
          <h2 className="ov-panel-title" id="sj-title">
            Hành trình sinh viên
          </h2>
          <p className="sj-desc">
            Bạn đang ở {termLabel(today, admissionYear)}
            {remaining > 0 ? ` · còn ${remaining} kỳ` : " · kỳ cuối"}
          </p>
        </div>
      </div>

      <ol className="sj-timeline" aria-label="Các kỳ học" style={{ "--sj-cols": TOTAL_TERMS } as CSSProperties}>
        {Array.from({ length: TOTAL_TERMS }, (_, i) => i + 1).map((n) => {
          const status = n < shown ? "done" : n === shown ? "current" : "future";
          return (
            <li key={n} className="sj-item" aria-current={status === "current" ? "step" : undefined}>
              {status === "current" && (
                <div className="sj-marker" aria-hidden="true">
                  <span className="sj-here-tag">BẠN Ở ĐÂY</span>
                  <span className="sj-foxy-flag">
                    <Image src="/foxy/frames/stand-read/01.webp" alt="" width={32} height={40} className="sj-foxy-img" />
                    <Flag size={14} strokeWidth={2.6} className="sj-flag-icon" />
                  </span>
                </div>
              )}
              <div className={`sj-node sj-node--${status}`}>
                <span className="sj-node-top">
                  <span className="sj-node-code">Kỳ {n}</span>
                  {status === "done" && <Check size={13} strokeWidth={3} aria-hidden="true" />}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
