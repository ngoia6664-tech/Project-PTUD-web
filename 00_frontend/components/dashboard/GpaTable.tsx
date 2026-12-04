"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";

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
}: GpaTableProps) {
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const isCardLayout = useSyncExternalStore(subscribeToCards, getCardLayout, () => false);
  const tableRef = useRef<HTMLTableElement>(null);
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

  const numInputStyle = (hasErr?: string, minWidth = 66) => ({
    minWidth,
    width: "100%",
    padding: "6px 6px",
    textAlign: "center" as const,
    borderColor: hasErr ? "color-mix(in srgb, var(--tag-noti-bg) 50%, var(--text-main))" : undefined,
  });

  return (
    <section className="dash-card dash-stack study-gpa-table" style={{ gap: 14 }}>
      <div className="dash-card-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="dash-card-title">Danh sách học phần tính GPA</h2>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: "0.82rem",
              color: "var(--text-sub)",
            }}
          >
            Bấm biểu tượng bút chì để sửa bất kỳ môn nào. Khi sửa{" "}
            <strong>TP1, TP2</strong> và <strong>Điểm thi</strong> (0–10), hệ
            thống tự tính <strong>ĐQT</strong> (= 0,7×TP1 + 0,3×TP2),{" "}
            <strong>Điểm HP</strong> (= 0,3×ĐQT + 0,7×Điểm thi) và{" "}
            <strong>Điểm chữ</strong>.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {rows.length > 0 && (
            <button
              type="button"
              className="dash-btn dash-btn--sm"
              onClick={onClearAll}
            >
              Xóa danh sách
            </button>
          )}
          <button
            type="button"
            className="dash-btn dash-btn--primary dash-btn--sm"
            onClick={() => {
              onAddManualRow();
              if (!window.matchMedia("(max-width: 1279px)").matches) return;
              window.requestAnimationFrame(() => {
                const input = tableRef.current?.querySelector<HTMLInputElement>('tbody tr:last-child input[aria-label="Môn thi"]');
                input?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
                input?.focus({ preventScroll: true });
              });
            }}
          >
            <Plus size={15} />
            Thêm môn nhập tay
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div
          style={{
            padding: "28px 18px",
            borderRadius: 8,
            border: "1.5px dashed var(--border)",
            background: "var(--bg-sub)",
            textAlign: "center",
            color: "var(--text-sub)",
            fontSize: "0.88rem",
          }}
        >
          Chưa có môn học nào. Hãy dán bảng điểm ở khung trên rồi bấm{" "}
          <strong>Phân tích</strong>, hoặc bấm{" "}
          <strong>Thêm môn nhập tay</strong>.
        </div>
      ) : (
        <div className="dash-table-wrap">
          <table ref={tableRef} className="dash-table">
            <thead>
              <tr>
                <th style={{ width: 40, textAlign: "center" }}>#</th>
                <th style={{ minWidth: 112 }}>Năm học</th>
                <th style={{ width: 72, textAlign: "center" }}>Học kỳ</th>
                <th style={{ minWidth: 200 }}>Môn thi</th>
                <th style={{ width: 64, textAlign: "center" }}>Lần</th>
                <th style={{ width: 78, textAlign: "center" }}>TP1</th>
                <th style={{ width: 78, textAlign: "center" }}>TP2</th>
                <th style={{ width: 74, textAlign: "center" }}>ĐQT</th>
                <th style={{ width: 84, textAlign: "center" }}>Điểm thi</th>
                <th style={{ width: 82, textAlign: "center" }}>Điểm HP</th>
                <th style={{ width: 82, textAlign: "center" }}>Điểm chữ</th>
                <th style={{ width: 74, textAlign: "center" }}>Thang 4</th>
                <th style={{ width: 88, textAlign: "center" }}>Tín chỉ *</th>
                <th style={{ width: 82, textAlign: "center" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const liveErr = validateRow(row);
                const err = rowErrors[row.id];
                const score4 = letterToScore4(row.diemChu);
                const editable = row.isEditing;
                const isHighlighted = highlightedRowId === row.id;
                const isExpanded = expandedRows[row.id] ?? (isHighlighted || editable);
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

                const rowStyle = isHighlighted
                  ? {
                      background: "color-mix(in srgb, var(--tag-noti-bg) 6%, var(--bg-card))",
                      boxShadow: "inset 3px 0 0 var(--tag-noti-bg)",
                    }
                  : editable
                    ? { background: "var(--bg-sub)" }
                    : undefined;

                const errTextStyle = {
                  marginTop: 2,
                  fontSize: "var(--gpa-error-font, 0.72rem)",
                  color: "color-mix(in srgb, var(--tag-noti-bg) 50%, var(--text-main))",
                  lineHeight: 1.25,
                };

                return (
                  <tr key={row.id} style={rowStyle} data-mobile-expanded={isExpanded}
                    onKeyDown={(event) => {
                      if (event.key !== "Escape" || !window.matchMedia("(max-width: 1279px)").matches) return;
                      setExpandedRows((previous) => ({ ...previous, [row.id]: false }));
                      event.currentTarget.querySelector<HTMLButtonElement>(".gpa-mobile-summary button")?.focus();
                    }}>
                    <td className="gpa-mobile-summary">
                      <button type="button" className="gpa-mobile-toggle" aria-expanded={isExpanded}
                        aria-controls={["year", "semester", "course", "attempt", "tp1", "tp2", "dqt", "exam", "score10", "letter", "score4", "credits", "actions"].map((field) => `${fieldPrefix}-${field}`).join(" ")}
                        aria-label={`${row.mon || "Môn chưa có tên"}, điểm chữ ${row.diemChu || "chưa có"}, điểm học phần (thang 10): ${row.score10Input || "chưa có"}, điểm thang 4: ${score4 !== null ? score4.toFixed(1) : "chưa có"}, ${row.tinChiInput || "chưa có"} tín chỉ. ${isExpanded ? "Thu gọn" : "Mở để chỉnh sửa"}`}
                        onClick={() => {
                          setExpandedRows((previous) => ({ ...previous, [row.id]: !isExpanded }));
                          if (!isExpanded && !editable) onToggleEditRow(row.id);
                        }}>
                        <span className="gpa-mobile-letter" data-grade={row.diemChu.charAt(0) || "empty"} aria-hidden="true">{row.diemChu || "—"}</span>
                        <span className="gpa-mobile-course">
                          <strong>{row.mon || "Môn chưa có tên"}</strong>
                          <span className="gpa-mobile-credits">{row.tinChiInput || "—"} tín chỉ{!row.diemChu && " · Chưa có điểm chữ"}</span>
                          {isHighlighted && <span className="gpa-mobile-error">Cần kiểm tra thông tin bên dưới</span>}
                        </span>
                        <span className="gpa-mobile-score">
                          <span className="gpa-mobile-score10" aria-label={`Điểm học phần (thang 10): ${row.score10Input || "chưa có"}`}>
                            <span className="gpa-mobile-score-label">Điểm học phần (thang 10)</span>
                            <strong className="gpa-mobile-score-value">{row.score10Input || "—"}</strong>
                          </span>
                          <span className="gpa-mobile-score4" aria-label={`Quy đổi (thang 4): ${score4 !== null ? score4.toFixed(1) : "chưa có"}`}>
                            <span className="gpa-mobile-score-label">Quy đổi (thang 4)</span>
                            <strong className="gpa-mobile-score-value">{score4 !== null ? score4.toFixed(1) : "—"}</strong>
                          </span>
                        </span>
                        <ChevronDown size={18} aria-hidden="true" />
                      </button>
                    </td>
                    <td
                      className="gpa-row-index dash-num"
                      style={{
                        textAlign: "center",
                        color: isHighlighted ? "color-mix(in srgb, var(--tag-noti-bg) 50%, var(--text-main))" : "var(--text-sub)",
                        fontWeight: isHighlighted ? 700 : 400,
                        fontSize: "0.82rem",
                      }}
                    >
                      {idx + 1}
                    </td>

                    {/* Năm học */}
                    <td id={`${fieldPrefix}-year`} data-label="Năm học">
                      {editable ? (
                        <div>
                          <input
                            type="text"
                            className="dash-input dash-num"
                            style={{
                              minWidth: 102,
                              padding: "6px 8px",
                              textAlign: "center",
                              borderColor: namHocErr ? "color-mix(in srgb, var(--tag-noti-bg) 50%, var(--text-main))" : undefined,
                            }}
                            placeholder="2025-2026"
                            value={row.namHoc}
                            onChange={(e) =>
                              onChangeRow(row.id, { namHoc: e.target.value })
                            }
                            aria-label="Năm học"
                            aria-invalid={namHocErr ? true : undefined}
                          />
                          {namHocErr && (
                            <div style={errTextStyle}>{namHocErr}</div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span
                            className="dash-num"
                            style={{
                              whiteSpace: "nowrap",
                              fontSize: "0.84rem",
                            }}
                          >
                            {row.namHoc || "—"}
                          </span>
                          {namHocErr && (
                            <div style={errTextStyle}>{namHocErr}</div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Học kỳ */}
                    <td id={`${fieldPrefix}-semester`} data-label="Học kỳ" style={{ textAlign: "center" }}>
                      {editable ? (
                        <div>
                          <input
                            type="number"
                            min={1}
                            max={3}
                            step={1}
                            className="dash-input dash-num"
                            style={numInputStyle(hocKyErr, 54)}
                            placeholder="1"
                            value={row.hocKyInput}
                            onChange={(e) =>
                              onChangeRow(row.id, {
                                hocKyInput: e.target.value,
                              })
                            }
                            aria-label="Học kỳ"
                            aria-invalid={hocKyErr ? true : undefined}
                          />
                          {hocKyErr && (
                            <div style={errTextStyle}>{hocKyErr}</div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span
                            className="dash-num"
                            style={{ fontSize: "0.84rem" }}
                          >
                            {row.hocKyInput || "—"}
                          </span>
                          {hocKyErr && (
                            <div style={errTextStyle}>{hocKyErr}</div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Môn thi */}
                    <td id={`${fieldPrefix}-course`} data-label="Môn thi" className="gpa-field-wide">
                      {editable ? (
                        <div>
                          <input
                            type="text"
                            maxLength={200}
                            className="dash-input"
                            style={{
                              minWidth: 185,
                              padding: "6px 9px",
                              borderColor: monErr ? "color-mix(in srgb, var(--tag-noti-bg) 50%, var(--text-main))" : undefined,
                            }}
                            placeholder="Nhập tên môn học..."
                            value={row.mon}
                            onChange={(e) =>
                              onChangeRow(row.id, { mon: e.target.value })
                            }
                            aria-label="Môn thi"
                            aria-invalid={monErr ? true : undefined}
                          />
                          {monErr && <div style={errTextStyle}>{monErr}</div>}
                        </div>
                      ) : (
                        <div>
                          <strong style={{ fontSize: "0.88rem" }}>
                            {row.mon || "—"}
                          </strong>
                          {monErr && <div style={errTextStyle}>{monErr}</div>}
                        </div>
                      )}
                    </td>

                    {/* Lần */}
                    <td id={`${fieldPrefix}-attempt`} data-label="Lần thi" style={{ textAlign: "center" }}>
                      {editable ? (
                        <div>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            step={1}
                            className="dash-input dash-num"
                            style={numInputStyle(lanErr, 50)}
                            placeholder="1"
                            value={row.lanInput}
                            onChange={(e) =>
                              onChangeRow(row.id, { lanInput: e.target.value })
                            }
                            aria-label="Lần thi"
                            aria-invalid={lanErr ? true : undefined}
                          />
                          {lanErr && <div style={errTextStyle}>{lanErr}</div>}
                        </div>
                      ) : (
                        <div>
                          <span
                            className="dash-num"
                            style={{ fontSize: "0.84rem" }}
                          >
                            {row.lanInput || "—"}
                          </span>
                          {lanErr && <div style={errTextStyle}>{lanErr}</div>}
                        </div>
                      )}
                    </td>

                    {/* TP1 */}
                    <td id={`${fieldPrefix}-tp1`} data-label="TP1" style={{ textAlign: "center" }}>
                      {editable ? (
                        <div>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={0.1}
                            className="dash-input dash-num"
                            style={numInputStyle(tp1Err)}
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
                          {tp1Err && <div style={errTextStyle}>{tp1Err}</div>}
                        </div>
                      ) : (
                        <div>
                          <span
                            className="dash-num"
                            style={{
                              color: row.tp1Input ? "var(--text-main)" : "var(--text-sub)",
                            }}
                          >
                            {row.tp1Input || "—"}
                          </span>
                          {tp1Err && <div style={errTextStyle}>{tp1Err}</div>}
                        </div>
                      )}
                    </td>

                    {/* TP2 */}
                    <td id={`${fieldPrefix}-tp2`} data-label="TP2" style={{ textAlign: "center" }}>
                      {editable ? (
                        <div>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={0.1}
                            className="dash-input dash-num"
                            style={numInputStyle(tp2Err)}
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
                          {tp2Err && <div style={errTextStyle}>{tp2Err}</div>}
                        </div>
                      ) : (
                        <div>
                          <span
                            className="dash-num"
                            style={{
                              color: row.tp2Input ? "var(--text-main)" : "var(--text-sub)",
                            }}
                          >
                            {row.tp2Input || "—"}
                          </span>
                          {tp2Err && <div style={errTextStyle}>{tp2Err}</div>}
                        </div>
                      )}
                    </td>

                    {/* ĐQT (chỉ đọc, tự tính từ TP1 & TP2 — không cho nhập tay) */}
                    <td id={`${fieldPrefix}-dqt`} data-label="ĐQT (tự tính)" style={{ textAlign: "center" }}>
                      <span
                        className="dash-num"
                        style={{
                          fontWeight: row.dqtInput ? 600 : 400,
                          color: row.dqtInput ? "var(--text-main)" : "var(--text-sub)",
                        }}
                      >
                        {row.dqtInput || "—"}
                      </span>
                    </td>

                    {/* Điểm thi */}
                    <td id={`${fieldPrefix}-exam`} data-label="Điểm thi" style={{ textAlign: "center" }}>
                      {editable ? (
                        <div>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={0.1}
                            className="dash-input dash-num"
                            style={numInputStyle(thiErr, 68)}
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
                          {thiErr && <div style={errTextStyle}>{thiErr}</div>}
                        </div>
                      ) : (
                        <div>
                          <span
                            className="dash-num"
                            style={{
                              fontSize: "0.86rem",
                              color: row.diemThiInput ? "var(--text-main)" : "var(--text-sub)",
                            }}
                          >
                            {row.diemThiInput || "—"}
                          </span>
                          {thiErr && <div style={errTextStyle}>{thiErr}</div>}
                        </div>
                      )}
                    </td>

                    {/* Điểm HP (chỉ đọc, tự tính từ ĐQT & Điểm thi — không cho nhập tay) */}
                    <td id={`${fieldPrefix}-score10`} data-label="Điểm HP (tự tính)" style={{ textAlign: "center" }}>
                      <span
                        className="dash-num"
                        style={{
                          fontWeight: row.score10Input ? 700 : 400,
                          fontSize: "0.88rem",
                          color: row.score10Input ? "var(--text-main)" : "var(--text-sub)",
                        }}
                      >
                        {row.score10Input || "—"}
                      </span>
                    </td>

                    {/* Điểm chữ */}
                    <td id={`${fieldPrefix}-letter`} data-label="Điểm chữ" style={{ textAlign: "center" }}>
                      {row.diemChu ? (
                        <span
                          className={`dash-badge study-letter-grade ${
                            score4 !== null && score4 >= 3.5
                              ? "dash-badge--jade"
                              : score4 !== null && score4 >= 2.0
                                ? "dash-badge--gold"
                                : "dash-badge--crimson-soft"
                          }`}
                        >
                          {row.diemChu}
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-sub)" }}>—</span>
                      )}
                    </td>

                    {/* Thang 4 */}
                    <td
                      className="dash-num"
                      id={`${fieldPrefix}-score4`}
                      data-label="Thang 4"
                      style={{
                        textAlign: "center",
                        fontWeight: 700,
                        color: "var(--text-main)",
                      }}
                    >
                      {score4 !== null ? score4.toFixed(1) : "—"}
                    </td>

                    {/* Tín chỉ */}
                    <td id={`${fieldPrefix}-credits`} data-label="Tín chỉ *" style={{ textAlign: "center" }}>
                      <div>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          step={1}
                          required
                          className="dash-input dash-num"
                          style={numInputStyle(tinChiErr, 70)}
                          placeholder="1–10"
                          value={row.tinChiInput}
                          onChange={(e) =>
                            onChangeRow(row.id, { tinChiInput: e.target.value })
                          }
                          aria-label={`Số tín chỉ ${row.mon || "môn học"}`}
                          aria-invalid={tinChiErr ? true : undefined}
                        />
                        {tinChiErr && (
                          <div style={errTextStyle}>{tinChiErr}</div>
                        )}
                      </div>
                    </td>

                    {/* Thao tác: Sửa / Xong + Xóa */}
                    <td id={`${fieldPrefix}-actions`} data-label="Thao tác" className="gpa-field-wide gpa-row-actions">
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <button
                          type="button"
                          className="dash-mini-icon-btn"
                          style={
                            showDone
                              ? {
                                  background: "color-mix(in srgb, var(--green-done) 8%, var(--bg-card))",
                                  borderColor: "var(--green-done)",
                                }
                              : undefined
                          }
                          onClick={() => {
                            if (isCardLayout && !isExpanded) {
                              setExpandedRows((previous) => ({ ...previous, [row.id]: true }));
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
                            <Check size={13} color="var(--green-done)" />
                          ) : (
                            <Pencil size={13} color="var(--text-sub)" />
                          )}
                        </button>

                        <button
                          type="button"
                          className="dash-mini-icon-btn"
                          onClick={() => onDeleteRow(row.id)}
                          aria-label={`Xóa môn ${row.mon || "này"}`}
                          title="Xóa môn"
                        >
                          <Trash2 size={13} color="color-mix(in srgb, var(--tag-noti-bg) 50%, var(--text-main))" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <style jsx>{`
        .gpa-mobile-summary { display: none; }
        @media (max-width: 1279px) {
          :global(.pg-study--gpa) .study-gpa-table { --gpa-error-font: 12px; min-width: 0; padding: 12px; }
          :global(.pg-study--gpa) .study-gpa-table > .dash-card-head { align-items: stretch; flex-direction: column; gap: 12px; }
          :global(.pg-study--gpa) .study-gpa-table .dash-btn { min-height: 44px; }
          :global(.pg-study--gpa) .study-gpa-table .dash-table-wrap { border: 0; overflow: visible; background: none; }
          :global(.pg-study--gpa) .study-gpa-table .dash-table { display: block; width: 100%; min-width: 0; }
          :global(.pg-study--gpa) .study-gpa-table thead { display: none; }
          :global(.pg-study--gpa) .study-gpa-table tbody { display: grid; gap: 10px; }
          :global(.pg-study--gpa) .study-gpa-table tbody tr { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 10px; min-width: 0; padding: 10px; border: 1.5px solid var(--border-soft); border-radius: 8px; background: var(--bg-card); }
          :global(.pg-study--gpa) .study-gpa-table tbody tr[data-mobile-expanded="true"] { border-color: var(--gold); }
          :global(.pg-study--gpa) .study-gpa-table .dash-table td { display: block; min-width: 0; padding: 0; border: 0; }
          :global(.pg-study--gpa) .study-gpa-table .dash-table .gpa-mobile-summary,
          :global(.pg-study--gpa) .study-gpa-table .gpa-field-wide { grid-column: 1 / -1; }
          :global(.pg-study--gpa) .study-gpa-table .dash-table .gpa-row-index,
          :global(.pg-study--gpa) .study-gpa-table tr[data-mobile-expanded="false"] td:not(.gpa-mobile-summary, .gpa-row-actions) { display: none; }
          :global(.pg-study--gpa) .study-gpa-table td[data-label]::before { content: attr(data-label); display: block; margin-bottom: 4px; color: var(--text-sub); font: 600 0.75rem / 1.5 var(--font-sans); text-align: left; }
          :global(.pg-study--gpa) .study-gpa-table .dash-input { box-sizing: border-box; min-height: 44px; max-width: 100%; font-size: 1rem; }
          :global(.pg-study--gpa) .study-gpa-table .dash-table .gpa-row-actions { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
          :global(.pg-study--gpa) .study-gpa-table .dash-table .gpa-row-actions::before { margin: 0 auto 0 0; }
          :global(.pg-study--gpa) .study-gpa-table .dash-mini-icon-btn { display: inline-flex; flex: none; width: 44px; height: 44px; min-width: 44px; min-height: 44px; border-width: 1.5px; }
          :global(.pg-study--gpa) .study-gpa-table .dash-mini-icon-btn > :global(svg) { width: 18px; height: 18px; }
          .gpa-mobile-toggle { display: grid; grid-template-columns: 56px minmax(0, 1fr) 244px 18px; align-items: center; gap: 10px; width: 100%; min-height: 72px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--text-main); font-family: var(--font-sans); text-align: left; cursor: pointer; }
          .gpa-mobile-toggle:focus-visible { outline: 3px solid var(--gold); outline-offset: 4px; }
          .gpa-mobile-toggle[aria-expanded="true"] > :global(svg) { transform: rotate(180deg); }
          .gpa-mobile-course { min-width: 0; overflow-wrap: anywhere; }
          .gpa-mobile-course strong { display: block; color: var(--text-main); font: 600 1rem / 1.5 var(--font-sans); }
          .gpa-mobile-course > span { display: block; margin-top: 4px; color: var(--text-sub); font: 400 0.8125rem / 1.5 var(--font-sans); }
          .gpa-mobile-letter { display: grid; place-items: center; width: 56px; min-height: 56px; border: 1.5px solid var(--border-soft); border-radius: 8px; background: var(--bg-sub); color: var(--text-main); font: 700 32px / 1.2 var(--font-mono); }
          .gpa-mobile-letter[data-grade="A"] { background: color-mix(in srgb, var(--green-done) 12%, var(--bg-card)); color: color-mix(in srgb, var(--green-done) 45%, var(--text-main)); }
          .gpa-mobile-letter[data-grade="B"] { background: color-mix(in srgb, var(--green-done) 6%, var(--bg-card)); color: color-mix(in srgb, var(--green-done) 30%, var(--text-main)); }
          .gpa-mobile-letter:is([data-grade="D"], [data-grade="F"]) { background: color-mix(in srgb, var(--tag-noti-bg) 8%, var(--bg-card)); color: color-mix(in srgb, var(--tag-noti-bg) 40%, var(--text-main)); }
          .gpa-mobile-score { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: 12px; min-width: 0; }
          .gpa-mobile-score > span { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
          .gpa-mobile-score-label { color: var(--text-sub); font: 400 0.75rem / 1.3 var(--font-sans); overflow-wrap: anywhere; }
          .gpa-mobile-score-value { color: var(--text-main); font: 700 1.375rem / 1.3 var(--font-mono); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
          .gpa-mobile-score4 .gpa-mobile-score-value { color: var(--text-sub); font-size: 1.125rem; line-height: calc(1.375rem * 1.3); }
          .gpa-mobile-course .gpa-mobile-error { color: var(--text-main); font-weight: 600; }
        }
        @media (max-width: 767px) {
          .gpa-mobile-toggle { grid-template-columns: 56px minmax(0, 1fr) 18px; }
          .gpa-mobile-score { grid-column: 1 / -1; grid-row: 2; padding-top: 8px; border-top: 1px solid var(--border-soft); }
          .gpa-mobile-toggle > :global(svg) { grid-column: 3; grid-row: 1; }
        }
      `}</style>
    </section>
  );
}
