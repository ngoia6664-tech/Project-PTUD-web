"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import GpaTable, {
  GPA_REFERENCE_RULES,
  VALID_LETTER_GRADES,
  parseScore0To10,
  round1,
  score10ToLetter,
  validateIntInRange,
  validateMon,
  validateNamHoc,
  validateScore0To10,
  type GpaCourseRow,
  type GpaRowError,
} from "@/components/dashboard/GpaTable";
import { ApiError, apiFetch } from "@/lib/api";

/**
 * Trang Tính điểm GPA (/dashboard/gpa) nối trực tiếp với backend Express:
 * - Tự gọi GET /grades/getSnapShot và GET /grades/summary khi vào trang để nạp lại bảng điểm đã lưu và hiển thị GPA ngay.
 * - Hỗ trợ dán nhiều lần: nối chữ mới vào rawText cách nhau 1 dòng trống, gửi toàn bộ lên POST /grades/parse.
 * - Lưu tín chỉ đã nhập theo tên môn (tinChiTheoMon) và tự điền lại khi nhận courses mới.
 * - Mỗi dòng đều có nút Sửa / Xong để chỉnh trực tiếp; ĐQT & Điểm HP luôn read-only tự tính theo TP1, TP2, Điểm thi.
 * - Nút "Lưu bảng điểm" gọi PUT /grades/saveSnapShot { courses } (gửi 8 trường gốc, server tự tính lại).
 * - Nút "Tính GPA" gọi POST /grades/gpa { courses } → hiển thị GPA 2 chữ số thập phân.
 * - Nút "Xóa hết, dán lại" chỉ xóa state trên giao diện, không xóa snapshot đã lưu trên server.
 */

interface ParsedCourseApi {
  namHoc: string;
  hocKy: number;
  mon: string;
  lan: number;
  tp1?: number | null;
  tp2?: number | null;
  dqt?: number | null;
  diemThi: number | null;
  diemHP: number | null;
  diemChu: string | null;
}

interface SnapshotCourse extends ParsedCourseApi {
  tinChi: number;
}

interface SaveSnapshotCoursePayload {
  namHoc: string;
  hocKy: number;
  mon: string;
  lan: number;
  tp1: number;
  tp2: number;
  diemThi: number;
  tinChi: number;
}

interface ParseGradesResponse {
  courses: ParsedCourseApi[];
  message?: string;
}

interface CalcGpaResponse {
  GPA: number;
  message?: string;
}

interface SaveSnapShotResponse {
  ok?: boolean;
  message?: string;
}

interface GetSnapShotResponse {
  ok?: boolean;
  courses: SnapshotCourse[];
  message?: string;
}

interface GradesSummaryResponse {
  ok?: boolean;
  message?: string;
  summary: {
    GPA: number;
    totalCredits: number;
    coursesCount: number;
  } | null;
}

function formatScoreInput(value: number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(1) : "";
}

function extractErrorRowIndex(message: string): number | null {
  const match = /Môn thứ\s+(\d+)/i.exec(message);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

export default function DashboardGpaPage() {
  // Toàn bộ chữ bảng điểm đã tích lũy qua các lần dán
  const [rawText, setRawText] = useState("");
  // Nội dung đang nhập/dán ở lần hiện tại
  const [pasteInput, setPasteInput] = useState("");
  // Số lần đã dán và phân tích thành công
  const [pasteCount, setPasteCount] = useState(0);
  // Ghi nhớ số tín chỉ đã nhập theo tên môn để giữ lại khi dán thêm bảng điểm mới
  const [tinChiTheoMon, setTinChiTheoMon] = useState<Record<string, string>>(
    {},
  );

  const [rows, setRows] = useState<GpaCourseRow[]>([]);
  const [rowErrors, setRowErrors] = useState<Record<string, GpaRowError>>({});
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);

  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseNotice, setParseNotice] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [calculating, setCalculating] = useState(false);
  const [gpaError, setGpaError] = useState<string | null>(null);
  const [gpaResult, setGpaResult] = useState<{
    gpa: number;
    courseCount: number;
    totalCredits: number;
  } | null>(null);
  const [isResultStale, setIsResultStale] = useState(false);

  // Tự động tải bảng điểm đã lưu và GPA tóm tắt từ server khi vào trang
  useEffect(() => {
    let cancelled = false;

    async function loadSnapshotAndSummary() {
      const [snapshotRes, summaryRes] = await Promise.allSettled([
        apiFetch<GetSnapShotResponse>("/grades/getSnapShot", { method: "GET" }),
        apiFetch<GradesSummaryResponse>("/grades/summary", { method: "GET" }),
      ]);
      if (cancelled) return;

      if (snapshotRes.status === "fulfilled") {
        const savedCourses = Array.isArray(snapshotRes.value?.courses)
          ? snapshotRes.value.courses
          : [];
        if (savedCourses.length > 0) {
          const nextTinChi: Record<string, string> = {};
          const restoredRows: GpaCourseRow[] = savedCourses.map((c, idx) => {
            const safeMon = typeof c.mon === "string" ? c.mon : "";
            const courseKey = safeMon.trim();
            const creditStr =
              Number.isInteger(c.tinChi) && c.tinChi >= 1 && c.tinChi <= 10
                ? String(c.tinChi)
                : "";
            if (courseKey && creditStr) {
              nextTinChi[courseKey] = creditStr;
            }
            return {
              id: `snapshot_${idx}_${courseKey}`,
              source: "parsed",
              isEditing: false,
              namHoc: typeof c.namHoc === "string" ? c.namHoc : "",
              hocKyInput: c.hocKy != null ? String(c.hocKy) : "",
              mon: safeMon,
              lanInput: c.lan != null ? String(c.lan) : "",
              tp1Input: formatScoreInput(c.tp1),
              tp2Input: formatScoreInput(c.tp2),
              dqtInput: formatScoreInput(c.dqt),
              diemThiInput: formatScoreInput(c.diemThi),
              score10Input: formatScoreInput(c.diemHP),
              diemChu: typeof c.diemChu === "string" ? c.diemChu : "",
              tinChiInput: creditStr,
            };
          });

          setRows(restoredRows);
          setTinChiTheoMon(nextTinChi);
          setSaveNotice(
            `Đã tải lại ${restoredRows.length} môn từ bảng điểm đã lưu trên hệ thống.`,
          );
        }
      }

      if (summaryRes.status === "fulfilled") {
        const summary = summaryRes.value?.summary;
        if (summary && Number.isFinite(Number(summary.GPA))) {
          setGpaResult({
            gpa: Number(summary.GPA),
            courseCount: Number(summary.coursesCount) || 0,
            totalCredits: Number(summary.totalCredits) || 0,
          });
          setIsResultStale(false);
        }
      }
    }

    loadSnapshotAndSummary();
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Kiểm tra toàn bộ 8 trường bắt buộc trước khi gửi PUT /grades/saveSnapShot.
   */
  function validateForSave(): {
    courses: SaveSnapshotCoursePayload[];
    errorMessage: string | null;
  } {
    if (rows.length === 0) {
      return {
        courses: [],
        errorMessage:
          "Vui lòng phân tích bảng điểm hoặc thêm ít nhất 1 môn học.",
      };
    }

    if (rows.length > 100) {
      return {
        courses: [],
        errorMessage: "Danh sách không được vượt quá 100 môn học.",
      };
    }

    const nextRowErrors: Record<string, GpaRowError> = {};
    const courses: SaveSnapshotCoursePayload[] = [];

    for (const row of rows) {
      const err: GpaRowError = {};
      const cleanName = row.mon.trim();
      const rawCredits = (
        row.tinChiInput ||
        (cleanName ? (tinChiTheoMon[cleanName] ?? "") : "")
      ).trim();

      const monErr = validateMon(row.mon);
      if (monErr) err.mon = monErr;

      const namHocErr = validateNamHoc(row.namHoc);
      if (namHocErr) err.namHoc = namHocErr;

      const hocKyErr = validateIntInRange(row.hocKyInput, 1, 3);
      if (hocKyErr) err.hocKy = hocKyErr;

      const lanErr = validateIntInRange(row.lanInput, 1, 10);
      if (lanErr) err.lan = lanErr;

      const tp1Err = validateScore0To10(row.tp1Input);
      if (tp1Err) err.tp1 = tp1Err;

      const tp2Err = validateScore0To10(row.tp2Input);
      if (tp2Err) err.tp2 = tp2Err;

      const thiErr = validateScore0To10(row.diemThiInput);
      if (thiErr) err.diemThi = thiErr;

      const tinChiErr = validateIntInRange(rawCredits, 1, 10);
      if (tinChiErr) err.tinChi = tinChiErr;

      if (Object.keys(err).length > 0) {
        nextRowErrors[row.id] = err;
      } else {
        courses.push({
          namHoc: row.namHoc.trim(),
          hocKy: Number(row.hocKyInput.trim()),
          mon: cleanName,
          lan: Number(row.lanInput.trim()),
          tp1: parseScore0To10(row.tp1Input)!,
          tp2: parseScore0To10(row.tp2Input)!,
          diemThi: parseScore0To10(row.diemThiInput)!,
          tinChi: Number(rawCredits),
        });
      }
    }

    if (Object.keys(nextRowErrors).length > 0) {
      setRowErrors(nextRowErrors);
      setHighlightedRowId(null);
      return {
        courses: [],
        errorMessage:
          "Một số môn có dữ liệu chưa hợp lệ. Vui lòng kiểm tra các ô báo lỗi đỏ trong bảng trước khi lưu.",
      };
    }

    setRowErrors({});
    setHighlightedRowId(null);
    return { courses, errorMessage: null };
  }

  /**
   * Kiểm tra và dựng danh sách môn để gửi POST /grades/gpa.
   * Hỗ trợ dữ liệu cũ thiếu TP1/TP2 nếu đã có điểm chữ hợp lệ.
   */
  function validateForGpa(): {
    courses: { mon: string; diemChu: string; tinChi: number }[];
    totalCredits: number;
    errorMessage: string | null;
  } {
    if (rows.length === 0) {
      return {
        courses: [],
        totalCredits: 0,
        errorMessage:
          "Vui lòng phân tích bảng điểm hoặc thêm ít nhất 1 môn học.",
      };
    }

    if (rows.length > 100) {
      return {
        courses: [],
        totalCredits: 0,
        errorMessage: "Danh sách không được vượt quá 100 môn học.",
      };
    }

    const nextRowErrors: Record<string, GpaRowError> = {};
    const courses: { mon: string; diemChu: string; tinChi: number }[] = [];
    let totalCredits = 0;

    for (const row of rows) {
      const err: GpaRowError = {};
      const cleanName = row.mon.trim();
      const monErr = validateMon(row.mon);
      if (monErr) err.mon = monErr;

      let resolvedLetter = row.diemChu.trim();
      const parsedTp1 = parseScore0To10(row.tp1Input);
      const parsedTp2 = parseScore0To10(row.tp2Input);
      const resolvedDiemThi = parseScore0To10(row.diemThiInput);

      const hasAnyTpInput =
        row.tp1Input.trim() !== "" || row.tp2Input.trim() !== "";
      const needsComponentCalc =
        row.source === "manual" || hasAnyTpInput || resolvedLetter === "";

      if (needsComponentCalc) {
        if (parsedTp1 === null) err.tp1 = "Số 0–10";
        if (parsedTp2 === null) err.tp2 = "Số 0–10";
        if (resolvedDiemThi === null) err.diemThi = "Số 0–10";

        if (
          parsedTp1 !== null &&
          parsedTp2 !== null &&
          resolvedDiemThi !== null
        ) {
          const dqt = round1(0.7 * parsedTp1 + 0.3 * parsedTp2);
          const hp = round1(0.3 * dqt + 0.7 * resolvedDiemThi);
          resolvedLetter = score10ToLetter(hp);
        }
      } else if (
        !VALID_LETTER_GRADES.includes(
          resolvedLetter as (typeof VALID_LETTER_GRADES)[number],
        )
      ) {
        err.score10 = "Điểm chữ không hợp lệ";
      }

      const rawCredits = (
        row.tinChiInput ||
        (cleanName ? (tinChiTheoMon[cleanName] ?? "") : "")
      ).trim();
      const tinChiErr = validateIntInRange(rawCredits, 1, 10);
      if (tinChiErr) {
        err.tinChi = tinChiErr;
      }

      if (Object.keys(err).length > 0) {
        nextRowErrors[row.id] = err;
      } else {
        const numCredits = Number(rawCredits);
        totalCredits += numCredits;
        courses.push({
          mon: cleanName,
          diemChu: resolvedLetter,
          tinChi: numCredits,
        });
      }
    }

    if (Object.keys(nextRowErrors).length > 0) {
      setRowErrors(nextRowErrors);
      setHighlightedRowId(null);
      return {
        courses: [],
        totalCredits: 0,
        errorMessage:
          "Vui lòng nhập đủ tín chỉ nguyên (1–10) cho tất cả các môn và đủ TP1, TP2, Điểm thi (0–10) cho các môn đang nhập/sửa điểm.",
      };
    }

    setRowErrors({});
    setHighlightedRowId(null);
    return { courses, totalCredits, errorMessage: null };
  }

  async function handleParseTranscript(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (parsing) return;
    setParseError(null);
    setParseNotice(null);
    setGpaError(null);
    setSaveError(null);
    setSaveNotice(null);

    const newChunk = pasteInput.trim();
    if (!newChunk) {
      setParseError(
        rawText
          ? "Vui lòng dán thêm phần bảng điểm mới vào ô trên rồi bấm Phân tích."
          : "Vui lòng dán nội dung bảng điểm trước khi phân tích.",
      );
      return;
    }

    // Nối phần mới vào toàn bộ rawText đã dán trước đó (cách nhau 1 dòng trống)
    const combinedText = rawText ? `${rawText}\n\n${newChunk}` : newChunk;

    setParsing(true);
    try {
      // Luôn gửi TOÀN BỘ combinedText lên backend để backend tự gộp môn học lại
      const data = await apiFetch<ParseGradesResponse>("/grades/parse", {
        method: "POST",
        body: { text: combinedText },
      });

      const parsedCourses = Array.isArray(data?.courses) ? data.courses : [];

      const mappedParsed: GpaCourseRow[] = parsedCourses.map((c, idx) => {
        const safeMon = typeof c.mon === "string" ? c.mon : "";
        const courseKey = safeMon.trim();
        return {
          id: `parsed_${idx}_${courseKey}`,
          source: "parsed",
          isEditing: false,
          namHoc: typeof c.namHoc === "string" ? c.namHoc : "",
          hocKyInput: c.hocKy != null ? String(c.hocKy) : "",
          mon: safeMon,
          lanInput: c.lan != null ? String(c.lan) : "",
          tp1Input: formatScoreInput(c.tp1),
          tp2Input: formatScoreInput(c.tp2),
          dqtInput: formatScoreInput(c.dqt),
          diemThiInput: formatScoreInput(c.diemThi),
          score10Input: formatScoreInput(c.diemHP),
          diemChu: typeof c.diemChu === "string" ? c.diemChu : "",
          // Tự động điền lại số tín chỉ đã sửa trước đó, mặc định 2 tín chỉ
          tinChiInput: tinChiTheoMon[courseKey] ?? "2",
        };
      });

      const nextPasteCount = pasteCount + 1;
      setRawText(combinedText);
      setPasteInput("");
      setPasteCount(nextPasteCount);
      setRows((prev) => [
        ...mappedParsed,
        ...prev.filter((row) => row.source === "manual"),
      ]);
      setRowErrors({});
      setHighlightedRowId(null);
      if (gpaResult) setIsResultStale(true);
      setParseNotice(
        `Đã dán lần thứ ${nextPasteCount}. Hiện có ${mappedParsed.length} môn sau khi gộp (tín chỉ mặc định là 2, bạn có thể sửa từng môn hoặc bấm Tính GPA ngay).`,
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể phân tích bảng điểm. Vui lòng thử lại.";
      setParseError(msg);
    } finally {
      setParsing(false);
    }
  }

  function handleAddManualRow() {
    const defaultYear =
      rows.find((r) => r.namHoc.trim() !== "")?.namHoc.trim() || "2025-2026";
    setRows((prev) => [
      ...prev,
      {
        id: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        source: "manual",
        isEditing: true,
        namHoc: defaultYear,
        hocKyInput: "1",
        mon: "",
        lanInput: "1",
        tp1Input: "",
        tp2Input: "",
        dqtInput: "",
        diemThiInput: "",
        score10Input: "",
        diemChu: "",
        tinChiInput: "2",
      },
    ]);
    setGpaError(null);
    setSaveError(null);
    setSaveNotice(null);
    if (gpaResult) setIsResultStale(true);
  }

  function handleToggleEditRow(id: string) {
    setRows((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, isEditing: !row.isEditing } : row,
      ),
    );
  }

  function handleChangeRow(
    id: string,
    patch: Partial<Omit<GpaCourseRow, "id" | "source">>,
  ) {
    const targetRow = rows.find((r) => r.id === id);
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );

    // Cập nhật bộ nhớ tín chỉ theo tên môn mỗi khi người dùng thay đổi tín chỉ hoặc tên môn
    if (targetRow) {
      const nextMon = (patch.mon ?? targetRow.mon).trim();
      const nextTinChi = patch.tinChiInput ?? targetRow.tinChiInput;
      if (nextMon) {
        setTinChiTheoMon((prev) => {
          if (nextTinChi === "") {
            if (!(nextMon in prev)) return prev;
            const copy = { ...prev };
            delete copy[nextMon];
            return copy;
          }
          if (prev[nextMon] === nextTinChi) return prev;
          return { ...prev, [nextMon]: nextTinChi };
        });
      }
    }

    setRowErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (highlightedRowId === id) setHighlightedRowId(null);
    setGpaError(null);
    setSaveError(null);
    setSaveNotice(null);
    if (gpaResult) setIsResultStale(true);
  }

  function handleDeleteRow(id: string) {
    setRows((prev) => prev.filter((row) => row.id !== id));
    setRowErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (highlightedRowId === id) setHighlightedRowId(null);
    setSaveError(null);
    setSaveNotice(null);
    if (gpaResult) setIsResultStale(true);
  }

  // Nút "Xóa hết, dán lại": chỉ xóa trên giao diện, KHÔNG tự xóa dữ liệu đã lưu trên server
  function handleResetAll() {
    setRawText("");
    setPasteInput("");
    setPasteCount(0);
    setTinChiTheoMon({});
    setRows([]);
    setRowErrors({});
    setHighlightedRowId(null);
    setGpaResult(null);
    setGpaError(null);
    setParseError(null);
    setParseNotice(null);
    setSaveError(null);
    setSaveNotice(null);
    setIsResultStale(false);
  }

  async function handleSaveSnapshot() {
    if (saving || calculating) return;
    setSaveError(null);
    setSaveNotice(null);
    setGpaError(null);

    const { courses, errorMessage } = validateForSave();
    if (errorMessage) {
      setSaveError(errorMessage);
      return;
    }

    setSaving(true);
    try {
      const data = await apiFetch<SaveSnapShotResponse>(
        "/grades/saveSnapShot",
        {
          method: "PUT",
          body: { courses },
        },
      );
      setRows((prev) => prev.map((row) => ({ ...row, isEditing: false })));
      setHighlightedRowId(null);
      setSaveNotice(data?.message || "Lưu bảng điểm lên hệ thống thành công.");

      // Đồng bộ lại GPA tóm tắt từ server sau khi lưu thành công
      try {
        const summaryRes = await apiFetch<GradesSummaryResponse>(
          "/grades/summary",
          { method: "GET" },
        );
        if (
          summaryRes?.summary &&
          Number.isFinite(Number(summaryRes.summary.GPA))
        ) {
          setGpaResult({
            gpa: Number(summaryRes.summary.GPA),
            courseCount: Number(summaryRes.summary.coursesCount) || 0,
            totalCredits: Number(summaryRes.summary.totalCredits) || 0,
          });
          setIsResultStale(false);
        }
      } catch {
        // Không ảnh hưởng trạng thái lưu thành công
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể lưu bảng điểm. Vui lòng thử lại.";
      setSaveError(msg);
      const rowNum = extractErrorRowIndex(msg);
      if (rowNum !== null && rowNum <= rows.length) {
        setHighlightedRowId(rows[rowNum - 1].id);
      } else {
        setHighlightedRowId(null);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCalculateGpa() {
    if (calculating || saving) return;
    setGpaError(null);

    const { courses, totalCredits, errorMessage } = validateForGpa();
    if (errorMessage) {
      setGpaError(errorMessage);
      return;
    }

    setCalculating(true);
    try {
      const data = await apiFetch<CalcGpaResponse>("/grades/gpa", {
        method: "POST",
        body: { courses },
      });

      const numericGpa = Number(data?.GPA);
      if (Number.isNaN(numericGpa)) {
        setGpaError("Máy chủ trả về kết quả GPA không hợp lệ.");
        return;
      }

      setGpaResult({
        gpa: numericGpa,
        courseCount: courses.length,
        totalCredits,
      });
      setIsResultStale(false);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể tính GPA. Vui lòng thử lại.";
      setGpaError(msg);
    } finally {
      setCalculating(false);
    }
  }

  const hasAnyData =
    rawText !== "" ||
    pasteInput !== "" ||
    rows.length > 0 ||
    Object.keys(tinChiTheoMon).length > 0;

  return (
    <>
      <DashboardPageHeader
        breadcrumbs={[
          { label: "Tổng quan", href: "/dashboard" },
          { label: "Học tập", href: "/dashboard/study" },
          { label: "Tính GPA" },
        ]}
        title="Tính điểm"
        titleHighlight="GPA"
        description="Dán nối tiếp nhiều trang bảng điểm từ cổng đào tạo để phân tích gộp, lưu bảng điểm hoặc nhập môn thủ công và tính GPA thang 4."
      />

      <main className="dash-main">
        <div className="dash-stack">
          {/* Khu vực dán bảng điểm nối tiếp gọi POST /grades/parse */}
          <form
            className="dash-card dash-stack"
            style={{ gap: 14 }}
            onSubmit={handleParseTranscript}
          >
            <div className="dash-card-head" style={{ marginBottom: 0 }}>
              <h2 className="dash-card-title">
                <ClipboardPaste size={19} color="#8b1218" />
                Dán bảng điểm từ cổng đào tạo
              </h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <span className="dash-badge dash-badge--gold dash-num">
                  Đã dán {pasteCount} lần
                </span>
                <span className="dash-badge dash-badge--crimson-soft dash-num">
                  Đang có {rows.length} môn
                </span>
              </div>
            </div>

            <label className="dash-field">
              <span className="dash-label">
                {pasteCount > 0
                  ? "Dán thêm trang bảng điểm tiếp theo — hệ thống sẽ tự nối vào dữ liệu trước đó và giữ nguyên tín chỉ bạn đã nhập"
                  : "Sao chép bảng điểm (dạng bảng cách nhau bởi phím Tab) và dán vào ô dưới đây. Có thể dán nhiều lần cho nhiều trang."}
              </span>
              <textarea
                className="dash-input"
                rows={4}
                style={{
                  height: "auto",
                  minHeight: 108,
                  padding: "12px 14px",
                  resize: "vertical",
                  fontFamily: "inherit",
                  lineHeight: 1.5,
                }}
                placeholder={
                  pasteCount > 0
                    ? "Dán thêm phần bảng điểm tiếp theo vào đây..."
                    : "Dán các dòng bảng điểm từ hệ thống đào tạo KMA vào đây..."
                }
                value={pasteInput}
                onChange={(e) => {
                  setPasteInput(e.target.value);
                  if (parseError) setParseError(null);
                }}
                disabled={parsing}
              />
            </label>

            {parseError && (
              <div
                role="alert"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "#fdf0f0",
                  border: "1px solid rgba(139, 18, 24, 0.35)",
                  color: "#6b0c11",
                  fontSize: "0.85rem",
                  fontWeight: 500,
                }}
              >
                <AlertCircle size={16} style={{ flex: "none" }} />
                <span>{parseError}</span>
              </div>
            )}

            {parseNotice && (
              <div
                role="status"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "#e7f6ee",
                  border: "1px solid rgba(21, 104, 67, 0.35)",
                  color: "#104e31",
                  fontSize: "0.85rem",
                  fontWeight: 500,
                }}
              >
                <FileSpreadsheet size={16} style={{ flex: "none" }} />
                <span>{parseNotice}</span>
              </div>
            )}

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 10,
              }}
            >
              {hasAnyData && (
                <button
                  type="button"
                  className="dash-btn dash-btn--outline-crimson dash-btn--sm"
                  onClick={handleResetAll}
                  disabled={parsing || calculating || saving}
                >
                  <RotateCcw size={14} />
                  Xóa hết, dán lại
                </button>
              )}
              <button
                type="submit"
                className="dash-btn dash-btn--primary"
                disabled={parsing}
                aria-busy={parsing}
              >
                <Sparkles size={15} />
                {parsing
                  ? "Đang phân tích..."
                  : pasteCount > 0
                    ? "Nối thêm & Phân tích"
                    : "Phân tích"}
              </button>
            </div>
          </form>

          {/* Bảng môn học full-width để hiển thị đủ 13 cột KMA + nút Sửa/Xóa ở từng dòng */}
          <GpaTable
            rows={rows}
            rowErrors={rowErrors}
            highlightedRowId={highlightedRowId}
            onChangeRow={handleChangeRow}
            onToggleEditRow={handleToggleEditRow}
            onAddManualRow={handleAddManualRow}
            onDeleteRow={handleDeleteRow}
            onClearAll={handleResetAll}
          />

          {/* Card Kết quả GPA, nút Lưu bảng điểm & nút Tính GPA */}
          <section
            className="dash-card kma-seal-frame"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 18,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div
                className="dash-gpa-box"
                style={{ minWidth: 180, textAlign: "center", padding: "12px 20px" }}
              >
                <div style={{ fontSize: "0.78rem", color: "#5c5249" }}>
                  GPA thang 4.00
                </div>
                <div
                  className="dash-gpa-big dash-num"
                  style={{ fontSize: "2.2rem", margin: "2px 0" }}
                >
                  {gpaResult ? gpaResult.gpa.toFixed(2) : "—"}
                </div>
              </div>

              <div>
                <h2 className="dash-card-title" style={{ marginBottom: 4 }}>
                  <Calculator size={19} color="#8b1218" />
                  Kết quả GPA tổng kết
                </h2>
                <p
                  className="dash-num"
                  style={{ margin: 0, fontSize: "0.86rem", color: "#5c5249" }}
                >
                  {gpaResult
                    ? `Tính từ ${gpaResult.courseCount} môn học • Tổng ${gpaResult.totalCredits} tín chỉ`
                    : `Hiện có ${rows.length} môn trong danh sách. Điền đủ tín chỉ (1–10) rồi bấm Tính GPA hoặc Lưu bảng điểm.`}
                </p>
                {isResultStale && gpaResult && (
                  <p
                    role="status"
                    style={{
                      margin: "6px 0 0",
                      fontSize: "0.82rem",
                      color: "#7d5616",
                      fontWeight: 600,
                    }}
                  >
                    Bảng điểm vừa thay đổi — nhấn &ldquo;Tính GPA&rdquo; để cập nhật
                    kết quả mới.
                  </p>
                )}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 10,
              }}
            >
              <button
                type="button"
                className="dash-btn dash-btn--outline-crimson"
                onClick={handleSaveSnapshot}
                disabled={saving || calculating || rows.length === 0}
                aria-busy={saving}
              >
                <Save size={16} />
                {saving ? "Đang lưu..." : "Lưu bảng điểm"}
              </button>

              <button
                type="button"
                className="dash-btn dash-btn--primary"
                style={{ minWidth: 160 }}
                onClick={handleCalculateGpa}
                disabled={calculating || saving || rows.length === 0}
                aria-busy={calculating}
              >
                <Calculator size={16} />
                {calculating ? "Đang tính GPA..." : "Tính GPA"}
              </button>
            </div>

            {saveNotice && (
              <div
                role="status"
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "#e7f6ee",
                  border: "1px solid rgba(21, 104, 67, 0.35)",
                  color: "#104e31",
                  fontSize: "0.83rem",
                  fontWeight: 500,
                }}
              >
                <CheckCircle2
                  size={15}
                  style={{ flex: "none", marginTop: 2 }}
                />
                <span>{saveNotice}</span>
              </div>
            )}

            {(saveError || gpaError) && (
              <div
                role="alert"
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "#fdf0f0",
                  border: "1px solid rgba(139, 18, 24, 0.35)",
                  color: "#6b0c11",
                  fontSize: "0.83rem",
                }}
              >
                <AlertCircle
                  size={15}
                  style={{ flex: "none", marginTop: 2 }}
                />
                <span>{saveError ?? gpaError}</span>
              </div>
            )}
          </section>

          {/* Bảng tham chiếu thang quy đổi điểm */}
          <section className="dash-card">
            <h3 className="dash-card-title" style={{ marginBottom: 12 }}>
              Thang quy đổi điểm hệ 10 sang điểm chữ & hệ 4
            </h3>
            <div className="dash-chip-group">
              {GPA_REFERENCE_RULES.map((rule) => (
                <span key={rule.letter} className="dash-badge dash-badge--gold">
                  <strong>{rule.letter}</strong>: ≥ {rule.minScore10.toFixed(1)}{" "}
                  → {rule.score4.toFixed(1)}
                </span>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
