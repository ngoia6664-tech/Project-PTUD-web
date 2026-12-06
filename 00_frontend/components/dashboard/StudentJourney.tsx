"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Flag, X } from "lucide-react";
import { MOCK_CURRICULUM_RESPONSE, type Course } from "@/lib/mock/dashboard";
import "./student-journey.css";
import { useJourneySemesters, type JourneyStatus } from "./useJourneySemesters";

const STATUS_LABEL: Record<JourneyStatus, string> = {
  done: "Đã hoàn thành",
  current: "Đang học",
  future: "Chưa tới",
};

const COURSE_STATUS_LABEL: Record<Course["status"], string> = {
  "da-hoc": "Đã học",
  "dang-hoc": "Đang học",
  "chua-hoc": "Chưa học",
};

function calcSemesterGpa(courses: Course[]): string | null {
  let weighted = 0;
  let credits = 0;
  for (const c of courses) {
    if (typeof c.score4 === "number" && Number.isFinite(c.score4)) {
      weighted += c.score4 * c.credits;
      credits += c.credits;
    }
  }
  if (credits <= 0) return null;
  return (weighted / credits).toFixed(2);
}

export default function StudentJourney() {
  const { semesters, isDemoData } = useJourneySemesters();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const coursesBySem = useMemo(() => {
    const map = new Map<number, Course[]>();
    for (const c of MOCK_CURRICULUM_RESPONSE.data) {
      const list = map.get(c.semester) ?? [];
      list.push(c);
      map.set(c.semester, list);
    }
    return map;
  }, []);

  if (semesters.length === 0) return null;

  const selectedSem =
    selectedId !== null
      ? (semesters.find((s) => s.id === selectedId) ?? null)
      : null;
  const selectedCourses = selectedSem
    ? (coursesBySem.get(selectedSem.id) ?? [])
    : [];
  const selectedGpa = selectedSem ? calcSemesterGpa(selectedCourses) : null;

  return (
    <section
      className="ov-box sj-card"
      aria-labelledby="sj-title"
    >
      <div className="ov-panel-head">
        <div className="sj-head-left">
          <h2 className="ov-panel-title" id="sj-title">
            Hành trình sinh viên
            {isDemoData && <span className="ov-badge">Dữ liệu mẫu</span>}
          </h2>
          <p className="sj-desc">
            Chọn một học kỳ để xem danh sách môn học, tín chỉ và điểm số.
          </p>
        </div>

        <Link href="/dashboard/curriculum" className="ov-link">
          Xem lộ trình đầy đủ ›
        </Link>
      </div>

      <div className="sj-timeline" role="list" aria-label="Dòng thời gian học kỳ">
        {semesters.map((sem) => {
          const courses = coursesBySem.get(sem.id) ?? [];
          const gpa = sem.status === "done" ? calcSemesterGpa(courses) : null;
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
                aria-label={`${sem.label}, ${STATUS_LABEL[sem.status]}${gpa ? `, GPA ${gpa}` : ""}`}
                onClick={() =>
                  setSelectedId((prev) => (prev === sem.id ? null : sem.id))
                }
              >
                <span className="sj-node-top">
                  <span className="sj-node-code">HK {sem.id}</span>
                  {sem.status === "done" && (
                    <Check size={13} strokeWidth={3} aria-hidden="true" />
                  )}
                </span>

                <span className="sj-node-meta">
                  {sem.status === "done" && (gpa ? `GPA ${gpa}` : `${sem.credits} TC`)}
                  {sem.status === "current" && `${sem.courseCount} môn`}
                  {sem.status === "future" && "—"}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {selectedSem && (
        <div
          className="sj-detail"
          role="region"
          aria-label={`Chi tiết ${selectedSem.label}`}
        >
          <div className="sj-detail-head">
            <div className="sj-detail-title">
              <strong>{selectedSem.label}</strong>
              <span className={`sj-status-chip sj-status-chip--${selectedSem.status}`}>
                {STATUS_LABEL[selectedSem.status]}
              </span>
              {selectedGpa && (
                <span className="sj-gpa-chip">GPA {selectedGpa}</span>
              )}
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
              Số môn: <strong>{selectedSem.courseCount}</strong>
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

          {selectedCourses.length === 0 ? (
            <p className="sj-empty">Chưa có dữ liệu môn học cho học kỳ này.</p>
          ) : (
            <div className="sj-courses">
              {selectedCourses.map((course) => (
                <div key={course.id} className="sj-course-row">
                  <span className="sj-course-code">{course.code}</span>
                  <span className="sj-course-name">
                    <strong>{course.name}</strong>
                    <small>{course.credits} tín chỉ</small>
                  </span>
                  <span className="sj-course-grade">
                    {course.letterGrade ? (
                      <>
                        <span className="sj-grade-pill">{course.letterGrade}</span>
                        {typeof course.score10 === "number" && (
                          <small>{course.score10.toFixed(1)}</small>
                        )}
                      </>
                    ) : (
                      <span className="sj-course-state">
                        {COURSE_STATUS_LABEL[course.status]}
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}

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
