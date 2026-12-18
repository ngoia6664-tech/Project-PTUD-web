"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Flag, X } from "lucide-react";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import "./student-journey.css";
import { useJourneySemesters, type JourneyStatus } from "./useJourneySemesters";

const STATUS_LABEL: Record<JourneyStatus, string> = {
  done: "Kỳ đã qua",
  current: "Kỳ hiện tại",
  future: "Chưa tới",
};

/** Hành trình theo học kỳ, lấy từ chương trình đào tạo đã nhập (kỳ dự kiến của từng môn). */
export default function StudentJourney() {
  const router = useRouter();
  const { semesters, loading, error, reload } = useJourneySemesters();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const selectedSem =
    selectedId !== null ? (semesters?.find((s) => s.id === selectedId) ?? null) : null;
  const selectedCourses = selectedSem?.courses ?? [];

  return (
    <section className="ov-box sj-card" aria-labelledby="sj-title">
      <div className="ov-panel-head">
        <div className="sj-head-left">
          <h2 className="ov-panel-title" id="sj-title">
            Hành trình sinh viên
          </h2>
          <p className="sj-desc">
            Chọn một học kỳ để xem môn học, tín chỉ và môn đã hoàn thành.
          </p>
        </div>

        <Link href="/dashboard/curriculum" className="ov-link">
          Xem lộ trình đầy đủ ›
        </Link>
      </div>

      {loading && <DataSkeleton variant="list" count={2} />}
      {error && <ErrorState title="Không thể tải hành trình" message={error} onRetry={reload} />}
      {semesters?.length === 0 && (
        <EmptyState
          title="Chưa có chương trình đào tạo"
          description="Dán chương trình đào tạo từ qldt để xem hành trình theo từng học kỳ."
          actionLabel="Nhập chương trình đào tạo"
          onAction={() => router.push("/dashboard/curriculum")}
        />
      )}

      {semesters && semesters.length > 0 && (
        <div
          className="sj-timeline"
          role="list"
          aria-label="Dòng thời gian học kỳ"
          style={{ "--sj-cols": Math.min(semesters.length, 10) } as CSSProperties}
        >
          {semesters.map((sem) => {
            const isSelected = selectedId === sem.id;

            return (
              <div key={sem.id} className="sj-item" role="listitem">
                {sem.status === "current" && (
                  <div className="sj-marker" aria-hidden="true">
                    <span className="sj-here-tag">BẠN Ở ĐÂY</span>
                    <span className="sj-foxy-flag">
                      <Image
                        src="/foxy/frames/stand-read/01.webp"
                        alt=""
                        width={32}
                        height={40}
                        className="sj-foxy-img"
                      />
                      <Flag size={14} strokeWidth={2.6} className="sj-flag-icon" />
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  className={`sj-node sj-node--${sem.status}${isSelected ? " is-selected" : ""}`}
                  aria-expanded={isSelected}
                  aria-label={`${sem.label}, ${STATUS_LABEL[sem.status]}, ${sem.doneCount}/${sem.courseCount} môn, ${sem.credits} tín chỉ`}
                  onClick={() => setSelectedId((prev) => (prev === sem.id ? null : sem.id))}
                >
                  <span className="sj-node-top">
                    <span className="sj-node-code">
                      {sem.id === 0 ? "Chưa xếp" : `HK ${sem.id}`}
                    </span>
                    {sem.status === "done" && sem.doneCount === sem.courseCount && (
                      <Check size={13} strokeWidth={3} aria-hidden="true" />
                    )}
                  </span>

                  <span className="sj-node-meta">{sem.credits} TC</span>
                  <span className="sj-node-meta">
                    {sem.doneCount}/{sem.courseCount} môn
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {selectedSem && (
        <div className="sj-detail" role="region" aria-label={`Chi tiết ${selectedSem.label}`}>
          <div className="sj-detail-head">
            <div className="sj-detail-title">
              <strong>{selectedSem.label}</strong>
              <span className={`sj-status-chip sj-status-chip--${selectedSem.status}`}>
                {STATUS_LABEL[selectedSem.status]}
              </span>
            </div>

            <button
              type="button"
              className="sj-close"
              onClick={() => setSelectedId(null)}
              aria-label="Đóng chi tiết học kỳ"
            >
              <X size={16} strokeWidth={2.6} />
            </button>
          </div>

          <div className="sj-detail-stats">
            <span>
              Tín chỉ: <strong>{selectedSem.earnedCredits} / {selectedSem.credits}</strong>
            </span>
            <span>
              Môn hoàn thành: <strong>{selectedSem.doneCount} / {selectedSem.courseCount}</strong>
            </span>
            <span>
              Tiến độ: <strong>{selectedSem.progressPct}%</strong>
            </span>
          </div>

          <div
            className="sj-bar"
            role="progressbar"
            aria-label="Tiến độ học kỳ"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={selectedSem.progressPct}
          >
            <i style={{ width: `${selectedSem.progressPct}%` }} />
          </div>

          <div className="sj-courses">
            {selectedCourses.map((course) => (
              <div key={course.id} className="sj-course-row">
                <span className="sj-course-code">{course.code}</span>
                <span className="sj-course-name">
                  <strong>{course.name}</strong>
                  <small>{course.credits} tín chỉ</small>
                </span>
                <span className="sj-course-grade">
                  <span className="sj-course-state">
                    {course.completed ? "Hoàn thành" : "Chưa hoàn thành"}
                  </span>
                </span>
              </div>
            ))}
          </div>

          <div className="sj-detail-foot">
            <Link href="/dashboard/curriculum" className="ov-link">
              Xem chương trình đào tạo ›
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
