"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Info,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

/**
 * Bảng điểm chi tiết theo đúng cấu trúc cổng KMA:
 * # | Năm học | Học kỳ | Môn thi | Lần | TP1 | TP2 | ĐQT | Điểm thi | Điểm HP | Điểm chữ | Thang 4 | Tín chỉ * | Thao tác
 *
 * - Mỗi dòng đều có nút Sửa (Pencil) / Xong (Check) và nút Xóa (Trash2).
 * - ĐQT và Điểm HP luôn chỉ đọc (không cho input), tự động tính theo state:
 *   ĐQT = round1(0.7 * TP1 + 0.3 * TP2); Điểm HP = round1(0.3 * ĐQT + 0.7 * Điểm thi).
 * - Đổi Điểm HP sang Điểm chữ: làm tròn 1 chữ số, rồi >=9 A+, >=8.5 A, >=7.8 B+,
 *   >=7 B, >=6.3 C+, >=5.5 C, >=4.8 D+, >=4 D, còn lại F; chặn điểm ngoài 0–10.
 */

export type LetterGrade = "A+" | "A" | "B+" | "B" | "C+" | "C" | "D+" | "D" | "F";

export const VALID_LETTER_GRADES: readonly LetterGrade[] = [
  "A+",
  "A",
  "B+",
  "B",
  "C+",
  "C",
  "D+",
  "D",
  "F",
];

export const GPA_REFERENCE_RULES: {
  letter: LetterGrade;
  minScore10: number;
  score4: number;
}[] = [
  { letter: "A+", minScore10: 9.0, score4: 4.0 },
  { letter: "A", minScore10: 8.5, score4: 3.8 },
  { letter: "B+", minScore10: 7.8, score4: 3.5 },
  { letter: "B", minScore10: 7.0, score4: 3.0 },
  { letter: "C+", minScore10: 6.3, score4: 2.4 },
  { letter: "C", minScore10: 5.5, score4: 2.0 },
  { letter: "D+", minScore10: 4.8, score4: 1.5 },
  { letter: "D", minScore10: 4.0, score4: 1.0 },
  { letter: "F", minScore10: 0.0, score4: 0.0 },
];

export type LetterGradeTier = "a" | "b" | "c" | "d" | "empty";

export function getLetterGradeTier(letter: string): LetterGradeTier {
  const clean = letter.trim().toUpperCase();
  if (clean === "A+" || clean === "A") return "a";
  if (clean === "B+" || clean === "B") return "b";
  if (clean === "C+" || clean === "C") return "c";
  if (clean === "D+" || clean === "D" || clean === "F") return "d";
  return "empty";
}

export function round1(value: number): number {
  return Math.round(value * 10 + 1e-9) / 10;
}

export function parseScore0To10(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > 10) return null;
  return num;
}

export function isInvalidScoreInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed === "") return false;
  return parseScore0To10(trimmed) === null;
}

export function validateNamHoc(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{4}$/.test(trimmed)) {
    return "Dạng YYYY-YYYY";
  }
  const [a, b] = trimmed.split("-").map(Number);
  if (b !== a + 1) {
    return "Hai năm liên tiếp";
  }
  if (a > new Date().getFullYear()) {
    return "Năm đầu ≤ năm hiện tại";
  }
  return undefined;
}

export function validateIntInRange(
  raw: string,
  min: number,
  max: number,
): string | undefined {
  const trimmed = raw.trim();
  if (trimmed === "") return `Nguyên ${min}–${max}`;
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < min || num > max) {
    return `Nguyên ${min}–${max}`;
  }
  return undefined;
}

export function validateMon(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return "Không được trống";
  if (trimmed.length > 200) return "Tối đa 200 ký tự";
  return undefined;
}

export function validateScore0To10(raw: string): string | undefined {
  if (parseScore0To10(raw) === null) return "Số 0–10";
  return undefined;
}

/**
 * Hàm kiểm tra 1 dòng học phần dùng chung cho hiển thị lỗi từng ô, nút Tính GPA và nút Lưu bảng điểm.
 * Khớp hoàn toàn với validateCourse ở backend.
 */
export function validateRow(row: GpaCourseRow): GpaRowError {
  const err: GpaRowError = {};

  const namHocErr = validateNamHoc(row.namHoc);
  if (namHocErr) err.namHoc = namHocErr;

  const hocKyErr = validateIntInRange(row.hocKyInput, 1, 3);
  if (hocKyErr) err.hocKy = hocKyErr;

  const monErr = validateMon(row.mon);
  if (monErr) err.mon = monErr;

  const lanErr = validateIntInRange(row.lanInput, 1, 10);
  if (lanErr) err.lan = lanErr;

  const tp1Err = validateScore0To10(row.tp1Input);
  if (tp1Err) err.tp1 = tp1Err;

  const tp2Err = validateScore0To10(row.tp2Input);
  if (tp2Err) err.tp2 = tp2Err;

  const thiErr = validateScore0To10(row.diemThiInput);
  if (thiErr) err.diemThi = thiErr;

  const tinChiErr = validateIntInRange(row.tinChiInput, 1, 10);
  if (tinChiErr) err.tinChi = tinChiErr;

  return err;
}

function formatShortTerm(namHoc: string, hocKyInput: string): string {
  const shortYear = namHoc.trim().replace(/^(\d{4})\s*-\s*20(\d{2})$/, "$1-$2");
  const hk = hocKyInput.trim();
  if (shortYear && hk) return `${shortYear}\u00A0·\u00A0HK${hk}`;
  if (shortYear) return shortYear;
  if (hk) return `HK${hk}`;
  return "—";
}

export function formatRowErrorReasons(err: GpaRowError): string {
  const parts: string[] = [];
  if (err.namHoc) parts.push(`Năm học (${err.namHoc})`);
  if (err.hocKy) parts.push(`Học kỳ (${err.hocKy})`);
  if (err.mon) parts.push(`Tên môn (${err.mon})`);
  if (err.lan) parts.push(`Lần (${err.lan})`);
  if (err.tp1) parts.push(`TP1 (${err.tp1})`);
  if (err.tp2) parts.push(`TP2 (${err.tp2})`);
  if (err.diemThi) parts.push(`Điểm thi (${err.diemThi})`);
  if (err.tinChi) parts.push(`Tín chỉ (${err.tinChi})`);
  return parts.join(", ");
}

export function score10ToLetter(score: number): LetterGrade {
  const rounded = round1(score);
  if (rounded >= 9.0) return "A+";
  if (rounded >= 8.5) return "A";
  if (rounded >= 7.8) return "B+";
  if (rounded >= 7.0) return "B";
  if (rounded >= 6.3) return "C+";
  if (rounded >= 5.5) return "C";
  if (rounded >= 4.8) return "D+";
  if (rounded >= 4.0) return "D";
  return "F";
}

export function letterToScore4(letter: string): number | null {
  const found = GPA_REFERENCE_RULES.find((r) => r.letter === letter);
  return found ? found.score4 : null;
}

export interface GpaCourseRow {
  id: string;
  source: "parsed" | "manual";
  isEditing: boolean;
  namHoc: string;
  hocKyInput: string;
  mon: string;
  lanInput: string;
  tp1Input: string;
  tp2Input: string;
  dqtInput: string;
  diemThiInput: string;
  /** Điểm HP (thang 10 — chỉ đọc, tự tính từ TP1, TP2 và Điểm thi) */
  score10Input: string;
  diemChu: string;
  /** Số tín chỉ (chuỗi nguyên 1–10, bắt buộc) */
  tinChiInput: string;
}

export interface GpaRowError {
  namHoc?: string;
  hocKy?: string;
  mon?: string;
  lan?: string;
  tp1?: string;
  tp2?: string;
  dqt?: string;
  diemThi?: string;
  score10?: string;
  tinChi?: string;
}

interface GpaTableProps {
  rows: GpaCourseRow[];
  rowErrors: Record<string, GpaRowError>;
  highlightedRowId?: string | null;
  onChangeRow: (
    id: string,
    patch: Partial<Omit<GpaCourseRow, "id" | "source">>,
  ) => void;
  onToggleEditRow: (id: string) => void;
  onAddManualRow: () => void;
  onDeleteRow: (id: string) => void;
  onClearAll: () => void;
  onSyncCredits?: () => void;
  syncNotice: string | null;
  /** Bật nền nhấn bước đang thực hiện (Bước 2: Kiểm tra các môn) */
  isActiveStep?: boolean;
  /** Danh sách tên môn trùng để gắn dấu hiệu trực quan trên dòng tương ứng */
  duplicateCourses?: string[];
  /** id của <datalist> gợi ý tên môn (từ chương trình đào tạo), gắn vào ô tên môn khi nhập tay */
  courseListId?: string;
}

function subscribeToCards(onChange: () => void) {
  const media = window.matchMedia("(max-width: 1279px)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
const getCardLayout = () => window.matchMedia("(max-width: 1279px)").matches;

export default function GpaTable({
  rows,
  rowErrors,
  highlightedRowId,
  onChangeRow,
  onToggleEditRow,
  onAddManualRow,
  onDeleteRow,
  onClearAll,
  onSyncCredits,
  syncNotice,
  isActiveStep = false,
  duplicateCourses = [],
  courseListId,
}: GpaTableProps) {
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const isCardLayout = useSyncExternalStore(
    subscribeToCards,
    getCardLayout,
    () => false,
  );
  const tableRef = useRef<HTMLTableElement>(null);

  const duplicateSet = useMemo(() => {
    const s = new Set<string>();
    for (const name of duplicateCourses) {
      const key = name.trim().toLowerCase();
      if (key) s.add(key);
    }
    return s;
  }, [duplicateCourses]);

  // Cập nhật TP1, TP2 hoặc Điểm thi → tự tính ĐQT và Điểm HP (không cho sửa trực tiếp ĐQT & Điểm HP)
  function handleComponentScoreChange(
    row: GpaCourseRow,
    field: "tp1Input" | "tp2Input" | "diemThiInput",
    rawValue: string,
  ) {
    const nextTp1Raw = field === "tp1Input" ? rawValue : row.tp1Input;
    const nextTp2Raw = field === "tp2Input" ? rawValue : row.tp2Input;
    const nextThiRaw = field === "diemThiInput" ? rawValue : row.diemThiInput;

    const tp1 = parseScore0To10(nextTp1Raw);
    const tp2 = parseScore0To10(nextTp2Raw);
    const diemThi = parseScore0To10(nextThiRaw);

    let dqtInput = "";
    let score10Input = "";
    let diemChu = "";

    if (tp1 !== null && tp2 !== null) {
      const dqt = round1(0.7 * tp1 + 0.3 * tp2);
      dqtInput = dqt.toFixed(1);

      if (diemThi !== null) {
        const hp = round1(0.3 * dqt + 0.7 * diemThi);
        score10Input = hp.toFixed(1);
        diemChu = score10ToLetter(hp);
      }
    }

    onChangeRow(row.id, {
      [field]: rawValue,
      dqtInput,
      score10Input,
      diemChu,
    });
  }

  return (
    <section
      className={`dash-card dash-stack study-gpa-table gpa-step-card gpa-step-table ${isActiveStep ? "is-active" : ""}`}
      aria-labelledby="gpa-step-2-title"
    >
      <span className={`gpa-step-tag ${isActiveStep ? "is-active" : ""}`}>
        2 · KIỂM TRA CÁC MÔN
      </span>

      <div className="dash-card-head gpa-card-head">
        <div className="gpa-card-head-copy">
          <h2 id="gpa-step-2-title" className="dash-card-title">
            Danh sách học phần tính GPA ({rows.length})
          </h2>
          <p className="gpa-section-desc">
            Bấm biểu tượng bút chì để sửa bất kỳ môn nào. Khi sửa{" "}
            <strong>TP1, TP2</strong> và <strong>Điểm thi</strong> (0–10), hệ
            thống tự tính <strong>ĐQT</strong> (= 0,7×TP1 + 0,3×TP2),{" "}
            <strong>Điểm HP</strong> (= 0,3×ĐQT + 0,7×Điểm thi) và{" "}
            <strong>Điểm chữ</strong>.
          </p>
        </div>

        <div className="gpa-table-actions">
          <button
            type="button"
            className="dash-btn dash-btn--sm gpa-btn"
            disabled={!onSyncCredits || rows.length === 0}
            title={!onSyncCredits ? "Chưa có chương trình học" : undefined}
            onClick={onSyncCredits}
          >
            Đồng bộ tín chỉ theo chương trình
          </button>
          {rows.length > 0 && (
            <button
              type="button"
              className="dash-btn dash-btn--sm gpa-btn"
              onClick={onClearAll}
            >
              Xóa danh sách
            </button>
          )}
          <button
            type="button"
            className="dash-btn dash-btn--sm gpa-btn"
            onClick={() => {
              onAddManualRow();
              if (!window.matchMedia("(max-width: 1279px)").matches) return;
              window.requestAnimationFrame(() => {
                const input = tableRef.current?.querySelector<HTMLInputElement>(
                  'tbody tr:last-child input[aria-label="Môn thi"]',
                );
                input?.scrollIntoView({
                  block: "center",
                  behavior: window.matchMedia(
                    "(prefers-reduced-motion: reduce)",
                  ).matches
                    ? "instant"
                    : "smooth",
                });
                input?.focus({ preventScroll: true });
              });
            }}
          >
            <Plus size={15} strokeWidth={2.6} aria-hidden="true" />
            Thêm môn nhập tay
          </button>
        </div>
      </div>

      {syncNotice && (
        <div role="status" className="gpa-banner gpa-banner--info">
          <Info size={16} strokeWidth={2.4} aria-hidden="true" />
          <div className="gpa-banner-body">{syncNotice}</div>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="gpa-table-empty">
          Chưa có môn học nào. Hãy dán bảng điểm ở <strong>Bước 1</strong> rồi
          bấm <strong>Phân tích</strong>, hoặc bấm{" "}
          <strong>Thêm môn nhập tay</strong>.
        </div>
      ) : (
        <>
        <p className="gpa-table-legend">
          HP: điểm học phần · ĐQT: điểm quá trình · TC: tín chỉ
        </p>
        <div className="dash-table-wrap gpa-table-wrap">
          <table ref={tableRef} className="dash-table gpa-table">
            <thead>
              <tr className="gpa-thead-group">
                <th rowSpan={2} className="gpa-col-idx gpa-col-detail" title="Số thứ tự" aria-label="Số thứ tự">#</th>
                <th rowSpan={2} className="gpa-col-term gpa-col-detail" title="Năm học và học kỳ" aria-label="Học kỳ">Học kỳ</th>
                <th rowSpan={2} className="gpa-col-name" title="Tên môn học" aria-label="Môn thi">Môn thi</th>
                <th rowSpan={2} className="gpa-col-lan gpa-col-detail" title="Lần thi" aria-label="Lần thi">Lần</th>
                <th colSpan={4} className="gpa-col-group gpa-col-detail">Điểm thành phần</th>
                <th colSpan={3} className="gpa-col-group gpa-col-group--res">Kết quả</th>
                <th rowSpan={2} className="gpa-col-credits" title="Tín chỉ (bắt buộc)" aria-label="Tín chỉ bắt buộc">TC *</th>
                <th rowSpan={2} className="gpa-col-act" title="Thao tác" aria-label="Thao tác">Thao tác</th>
              </tr>
              <tr className="gpa-thead-sub">
                <th className="gpa-col-score gpa-col-detail" title="Điểm thành phần 1" aria-label="Điểm thành phần 1">TP1</th>
                <th className="gpa-col-score gpa-col-detail" title="Điểm thành phần 2" aria-label="Điểm thành phần 2">TP2</th>
                <th className="gpa-col-dqt gpa-col-detail" title="Điểm quá trình" aria-label="Điểm quá trình">ĐQT</th>
                <th className="gpa-col-exam gpa-col-detail" title="Điểm thi kết thúc học phần" aria-label="Điểm thi">Thi</th>
                <th className="gpa-col-hp" title="Điểm học phần" aria-label="Điểm học phần">HP</th>
                <th className="gpa-col-letter" title="Điểm chữ" aria-label="Điểm chữ">Chữ</th>
                <th className="gpa-col-score4" title="Điểm thang 4" aria-label="Điểm thang 4">Hệ 4</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const liveErr = validateRow(row);
                const err = rowErrors[row.id];
                const score4 = letterToScore4(row.diemChu);
                const gradeTier = getLetterGradeTier(row.diemChu);
                const editable = row.isEditing;
                const isHighlighted = highlightedRowId === row.id;
                const isDuplicate = duplicateSet.has(
                  row.mon.trim().toLowerCase(),
                );
                const isExpanded =
                  expandedRows[row.id] ?? (isHighlighted || editable);
                const showDone = editable && (!isCardLayout || isExpanded);
                const fieldPrefix = `gpa-${row.id}`;

                const namHocErr = err?.namHoc ?? liveErr.namHoc;
                const hocKyErr = err?.hocKy ?? liveErr.hocKy;
                const monErr = err?.mon ?? liveErr.mon;
                const lanErr = err?.lan ?? liveErr.lan;
                const tp1Err = err?.tp1 ?? liveErr.tp1;
                const tp2Err = err?.tp2 ?? liveErr.tp2;
                const thiErr = err?.diemThi ?? liveErr.diemThi;
                const tinChiErr = err?.tinChi ?? liveErr.tinChi;

                const hasRowError = Boolean(
                  namHocErr ||
                    hocKyErr ||
                    monErr ||
                    lanErr ||
                    tp1Err ||
                    tp2Err ||
                    thiErr ||
                    tinChiErr,
                );
                const isAlertRow = isHighlighted || hasRowError || isDuplicate;

                const rowClassName = [
                  isAlertRow ? "gpa-row--alert" : "",
                  editable ? "gpa-row--editing" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <tr
                    key={row.id}
                    className={rowClassName || undefined}
                    data-mobile-expanded={isExpanded}
                    onKeyDown={(event) => {
                      if (
                        event.key !== "Escape" ||
                        !window.matchMedia("(max-width: 1279px)").matches
                      ) {
                        return;
                      }
                      setExpandedRows((previous) => ({
                        ...previous,
                        [row.id]: false,
                      }));
                      event.currentTarget
                        .querySelector<HTMLButtonElement>(
                          ".gpa-mobile-summary button",
                        )
                        ?.focus();
                    }}
                  >
                    <td className="gpa-mobile-summary">
                      <button
                        type="button"
                        className="gpa-mobile-toggle"
                        aria-expanded={isExpanded}
                        aria-controls={[
                          "year",
                          "semester",
                          "course",
                          "attempt",
                          "tp1",
                          "tp2",
                          "dqt",
                          "exam",
                          "score10",
                          "letter",
                          "score4",
                          "credits",
                          "actions",
                        ]
                          .map((field) => `${fieldPrefix}-${field}`)
                          .join(" ")}
                        aria-label={`${row.mon || "Môn chưa có tên"}, điểm chữ ${row.diemChu || "chưa có"}, điểm học phần (thang 10): ${row.score10Input || "chưa có"}, điểm thang 4: ${score4 !== null ? score4.toFixed(1) : "chưa có"}, ${row.tinChiInput || "chưa có"} tín chỉ. ${isExpanded ? "Thu gọn" : "Mở để chỉnh sửa"}`}
                        onClick={() => {
                          setExpandedRows((previous) => ({
                            ...previous,
                            [row.id]: !isExpanded,
                          }));
                          if (!isExpanded && !editable) {
                            onToggleEditRow(row.id);
                          }
                        }}
                      >
                        <span
                          className={`gpa-mobile-letter gpa-grade-chip--${gradeTier}`}
                          data-grade={row.diemChu.charAt(0) || "empty"}
                          aria-hidden="true"
                        >
                          {row.diemChu || "—"}
                        </span>
                        <span className="gpa-mobile-course">
                          <strong>{row.mon || "Môn chưa có tên"}</strong>
                          <span className="gpa-mobile-credits">
                            {row.tinChiInput || "—"} tín chỉ
                            {!row.diemChu && " · Chưa có điểm chữ"}
                          </span>
                          {isAlertRow && (
                            <span className="gpa-mobile-error">
                              <AlertTriangle
                                size={13}
                                strokeWidth={2.5}
                                aria-hidden="true"
                              />
                              {isDuplicate
                                ? "Môn trùng đã giữ bản cũ"
                                : "Cần kiểm tra thông tin bên dưới"}
                            </span>
                          )}
                        </span>
                        <span className="gpa-mobile-score">
                          <span
                            className="gpa-mobile-score10"
                            aria-label={`Điểm học phần (thang 10): ${row.score10Input || "chưa có"}`}
                          >
                            <span className="gpa-mobile-score-label">
                              Điểm HP (10)
                            </span>
                            <strong className="gpa-mobile-score-value">
                              {row.score10Input || "—"}
                            </strong>
                          </span>
                          <span
                            className="gpa-mobile-score4"
                            aria-label={`Quy đổi (thang 4): ${score4 !== null ? score4.toFixed(1) : "chưa có"}`}
                          >
                            <span className="gpa-mobile-score-label">
                              Thang 4
                            </span>
                            <strong className="gpa-mobile-score-value">
                              {score4 !== null ? score4.toFixed(1) : "—"}
                            </strong>
                          </span>
                        </span>
                        <ChevronDown size={18} aria-hidden="true" />
                      </button>
                    </td>

                    <td className="gpa-row-index dash-num gpa-col-detail">
                      <span className="gpa-row-index-inner">
                        {isAlertRow && (
                          <AlertTriangle
                            size={13}
                            strokeWidth={2.6}
                            className="gpa-row-alert-icon"
                            aria-label={
                              isDuplicate
                                ? "Môn trùng"
                                : "Dòng có lỗi cần kiểm tra"
                            }
                          />
                        )}
                        {idx + 1}
                      </span>
                    </td>

                    {/* Học kỳ (gộp Năm học + Học kỳ: 2024-25 · HK1) */}
                    <td
                      id={`${fieldPrefix}-year`}
                      data-label="Học kỳ"
                      className="gpa-col-term-cell gpa-col-detail"
                    >
                      {editable ? (
                        <div className="gpa-term-edit">
                          <input
                            type="text"
                            className={`dash-input dash-num gpa-cell-input gpa-cell-input--year ${namHocErr ? "is-invalid" : ""}`}
                            placeholder="2025-2026"
                            value={row.namHoc}
                            onChange={(e) =>
                              onChangeRow(row.id, { namHoc: e.target.value })
                            }
                            aria-label="Năm học"
                            aria-invalid={namHocErr ? true : undefined}
                          />
                          <input
                            id={`${fieldPrefix}-semester`}
                            type="number"
                            min={1}
                            max={3}
                            step={1}
                            className={`dash-input dash-num gpa-cell-input gpa-cell-input--xs ${hocKyErr ? "is-invalid" : ""}`}
                            placeholder="HK"
                            value={row.hocKyInput}
                            onChange={(e) =>
                              onChangeRow(row.id, {
                                hocKyInput: e.target.value,
                              })
                            }
                            aria-label="Học kỳ"
                            aria-invalid={hocKyErr ? true : undefined}
                          />
                          {(namHocErr || hocKyErr) && (
                            <div className="gpa-cell-err">
                              {namHocErr || hocKyErr}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span className="dash-num gpa-cell-nowrap">
                            {formatShortTerm(row.namHoc, row.hocKyInput)}
                          </span>
                          {(namHocErr || hocKyErr) && (
                            <div className="gpa-cell-err">
                              {namHocErr || hocKyErr}
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Môn thi */}
                    <td
                      id={`${fieldPrefix}-course`}
                      data-label="Môn thi"
                      className="gpa-field-wide"
                    >
                      {editable ? (
                        <div>
                          <input
                            type="text"
                            maxLength={200}
                            className={`dash-input gpa-cell-input gpa-cell-input--name ${monErr ? "is-invalid" : ""}`}
                            placeholder="Nhập tên môn học..."
                            list={courseListId}
                            value={row.mon}
                            onChange={(e) =>
                              onChangeRow(row.id, { mon: e.target.value })
                            }
                            aria-label="Môn thi"
                            aria-invalid={monErr ? true : undefined}
                          />
                          {monErr && (
                            <div className="gpa-cell-err">{monErr}</div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <div className="gpa-course-title-row">
                            <strong className="gpa-course-title" title={row.mon || undefined}>
                              {row.mon || "—"}
                            </strong>
                            {Number(row.lanInput) > 1 && (
                              <span className="gpa-lan-chip">Lần {row.lanInput}</span>
                            )}
                            {isDuplicate && (
                              <span className="gpa-dup-chip">Trùng</span>
                            )}
                          </div>
                          <span className="gpa-course-meta-inline dash-num">
                            {formatShortTerm(row.namHoc, row.hocKyInput)}
                          </span>
                          {monErr && (
                            <div className="gpa-cell-err">{monErr}</div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Lần */}
                    <td
                      id={`${fieldPrefix}-attempt`}
                      data-label="Lần thi"
                      className="gpa-cell-center gpa-col-detail"
                    >
                      {editable ? (
                        <div>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            step={1}
                            className={`dash-input dash-num gpa-cell-input gpa-cell-input--xs ${lanErr ? "is-invalid" : ""}`}
                            placeholder="1"
                            value={row.lanInput}
                            onChange={(e) =>
                              onChangeRow(row.id, { lanInput: e.target.value })
                            }
                            aria-label="Lần thi"
                            aria-invalid={lanErr ? true : undefined}
                          />
                          {lanErr && (
                            <div className="gpa-cell-err">{lanErr}</div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span className="dash-num gpa-cell-val">
                            {row.lanInput || "—"}
                          </span>
                          {lanErr && (
                            <div className="gpa-cell-err">{lanErr}</div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* TP1 */}
                    <td
                      id={`${fieldPrefix}-tp1`}
                      data-label="TP1"
                      className="gpa-cell-center gpa-col-detail"
                    >
                      {editable ? (
                        <div>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={0.1}
                            className={`dash-input dash-num gpa-cell-input gpa-cell-input--num ${tp1Err ? "is-invalid" : ""}`}
                            placeholder="0–10"
                            value={row.tp1Input}
                            onChange={(e) =>
                              handleComponentScoreChange(
                                row,
                                "tp1Input",
                                e.target.value,
                              )
                            }
                            aria-label={`Điểm TP1 ${row.mon || "môn học"}`}
                            aria-invalid={tp1Err ? true : undefined}
                          />
                          {tp1Err && (
                            <div className="gpa-cell-err">{tp1Err}</div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span
                            className={`dash-num gpa-cell-val ${!row.tp1Input ? "is-empty" : ""}`}
                          >
                            {row.tp1Input || "—"}
                          </span>
                          {tp1Err && (
                            <div className="gpa-cell-err">{tp1Err}</div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* TP2 */}
                    <td
                      id={`${fieldPrefix}-tp2`}
                      data-label="TP2"
                      className="gpa-cell-center gpa-col-detail"
                    >
                      {editable ? (
                        <div>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={0.1}
                            className={`dash-input dash-num gpa-cell-input gpa-cell-input--num ${tp2Err ? "is-invalid" : ""}`}
                            placeholder="0–10"
                            value={row.tp2Input}
                            onChange={(e) =>
                              handleComponentScoreChange(
                                row,
                                "tp2Input",
                                e.target.value,
                              )
                            }
                            aria-label={`Điểm TP2 ${row.mon || "môn học"}`}
                            aria-invalid={tp2Err ? true : undefined}
                          />
                          {tp2Err && (
                            <div className="gpa-cell-err">{tp2Err}</div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span
                            className={`dash-num gpa-cell-val ${!row.tp2Input ? "is-empty" : ""}`}
                          >
                            {row.tp2Input || "—"}
                          </span>
                          {tp2Err && (
                            <div className="gpa-cell-err">{tp2Err}</div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* ĐQT (chỉ đọc, tự tính từ TP1 & TP2 — không cho nhập tay) */}
                    <td
                      id={`${fieldPrefix}-dqt`}
                      data-label="ĐQT (tự tính)"
                      className="gpa-cell-center gpa-col-detail"
                    >
                      <span
                        className={`dash-num gpa-cell-dqt ${!row.dqtInput ? "is-empty" : ""}`}
                      >
                        {row.dqtInput || "—"}
                      </span>
                    </td>

                    {/* Điểm thi */}
                    <td
                      id={`${fieldPrefix}-exam`}
                      data-label="Điểm thi"
                      className="gpa-cell-center gpa-col-detail"
                    >
                      {editable ? (
                        <div>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={0.1}
                            className={`dash-input dash-num gpa-cell-input gpa-cell-input--num ${thiErr ? "is-invalid" : ""}`}
                            placeholder="0–10"
                            value={row.diemThiInput}
                            onChange={(e) =>
                              handleComponentScoreChange(
                                row,
                                "diemThiInput",
                                e.target.value,
                              )
                            }
                            aria-label={`Điểm thi ${row.mon || "môn học"}`}
                            aria-invalid={thiErr ? true : undefined}
                          />
                          {thiErr && (
                            <div className="gpa-cell-err">{thiErr}</div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span
                            className={`dash-num gpa-cell-val ${!row.diemThiInput ? "is-empty" : ""}`}
                          >
                            {row.diemThiInput || "—"}
                          </span>
                          {thiErr && (
                            <div className="gpa-cell-err">{thiErr}</div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Điểm HP (chỉ đọc, tự tính từ ĐQT & Điểm thi — không cho nhập tay) */}
                    <td
                      id={`${fieldPrefix}-score10`}
                      data-label="Điểm HP (tự tính)"
                      className="gpa-cell-center"
                    >
                      <span
                        className={`dash-num gpa-cell-hp ${!row.score10Input ? "is-empty" : ""}`}
                      >
                        {row.score10Input || "—"}
                      </span>
                    </td>

                    {/* Điểm chữ */}
                    <td
                      id={`${fieldPrefix}-letter`}
                      data-label="Điểm chữ"
                      className="gpa-cell-center"
                    >
                      {row.diemChu ? (
                        <span
                          className={`gpa-grade-chip gpa-grade-chip--${gradeTier}`}
                        >
                          {row.diemChu}
                        </span>
                      ) : (
                        <span className="gpa-cell-empty">—</span>
                      )}
                    </td>

                    {/* Thang 4 */}
                    <td
                      className="dash-num gpa-cell-center gpa-cell-score4"
                      id={`${fieldPrefix}-score4`}
                      data-label="Thang 4"
                    >
                      {score4 !== null ? score4.toFixed(1) : "—"}
                    </td>

                    {/* Tín chỉ */}
                    <td
                      id={`${fieldPrefix}-credits`}
                      data-label="Tín chỉ *"
                      className="gpa-cell-center"
                    >
                      <div>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          step={1}
                          required
                          className={`dash-input dash-num gpa-cell-input gpa-cell-input--credits ${tinChiErr ? "is-invalid" : ""}`}
                          placeholder="1–10"
                          value={row.tinChiInput}
                          onChange={(e) =>
                            onChangeRow(row.id, { tinChiInput: e.target.value })
                          }
                          aria-label={`Số tín chỉ ${row.mon || "môn học"}`}
                          aria-invalid={tinChiErr ? true : undefined}
                        />
                        {tinChiErr && (
                          <div className="gpa-cell-err">{tinChiErr}</div>
                        )}
                      </div>
                    </td>

                    {/* Thao tác: Sửa / Xong + Xóa */}
                    <td
                      id={`${fieldPrefix}-actions`}
                      data-label="Thao tác"
                      className="gpa-field-wide gpa-row-actions"
                    >
                      <div className="gpa-row-act-group">
                        <button
                          type="button"
                          className={`dash-mini-icon-btn gpa-icon-btn ${showDone ? "gpa-icon-btn--done" : ""}`}
                          onClick={() => {
                            if (isCardLayout && !isExpanded) {
                              setExpandedRows((previous) => ({
                                ...previous,
                                [row.id]: true,
                              }));
                              if (!editable) onToggleEditRow(row.id);
                            } else {
                              onToggleEditRow(row.id);
                            }
                          }}
                          aria-label={
                            showDone
                              ? `Xong chỉnh sửa ${row.mon || "môn này"}`
                              : `Sửa môn ${row.mon || "này"}`
                          }
                          title={showDone ? "Xong" : "Sửa môn"}
                        >
                          {showDone ? (
                            <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                          ) : (
                            <Pencil size={14} strokeWidth={2.4} aria-hidden="true" />
                          )}
                        </button>

                        <button
                          type="button"
                          className="dash-mini-icon-btn gpa-icon-btn gpa-icon-btn--del"
                          onClick={() => onDeleteRow(row.id)}
                          aria-label={`Xóa môn ${row.mon || "này"}`}
                          title="Xóa môn"
                        >
                          <Trash2 size={14} strokeWidth={2.4} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </section>
  );
}
