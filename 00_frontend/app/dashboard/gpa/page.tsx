"use client";

import { foxyReact } from "@/lib/foxyReact";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  FileSpreadsheet,
  Info,
  RotateCcw,
  Save,
  Sparkles,
  Target,
} from "lucide-react";
import { StudyPageHeader } from "@/components/dashboard/StudyTabs";
import ScrollTopButton from "@/components/ui/ScrollTopButton";
import { DataSkeleton } from "@/components/ui/DataStates";
import GpaTable, {
  GPA_REFERENCE_RULES,
  formatRowErrorReasons,
  getLetterGradeTier,
  parseScore0To10,
  round1,
  score10ToLetter,
  validateRow,
  type GpaCourseRow,
  type GpaRowError,
} from "@/components/dashboard/GpaTable";
import { computeGpaTargetAdvice } from "@/components/dashboard/GpaTargetCard";
import { ApiError, apiFetch } from "@/lib/api";
import { fetchCurriculum, normalizeCourseName, programCredits, type CurriculumCourse, type CurriculumSummary } from "@/lib/curriculumApi";
import "@/components/dashboard/study-pixel.css";
import "@/components/dashboard/gpa-pixel.css";

/**
 * Trang Tính điểm GPA (/dashboard/gpa) nối trực tiếp với backend Express:
 * - Tự gọi GET /grades/getSnapShot và GET /grades/summary khi vào trang để nạp lại bảng điểm đã lưu và hiển thị GPA ngay.
 * - Hỗ trợ dán nhiều lần: chỉ gửi phần chữ vừa dán lên POST /grades/parse và gộp kết quả vào danh sách môn hiện có (giữ môn cũ/nhập tay).
 * - Lưu tín chỉ đã nhập theo tên môn (tinChiTheoMon) và giữ nguyên tín chỉ khi gặp môn trùng hoặc nâng lần thi.
 * - Mỗi dòng đều có nút Sửa / Xong để chỉnh trực tiếp; ĐQT & Điểm HP luôn read-only tự tính theo TP1, TP2, Điểm thi.
 * - Nút "Lưu bảng điểm" gọi PUT /grades/saveGradeSnapshot { courses } (gửi 8 trường gốc, server tự tính lại).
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

interface ParseWarning {
  line: number;
  mon: string;
  reason: string;
}

interface ParseGradesResponse {
  courses: ParsedCourseApi[];
  warnings?: ParseWarning[];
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

function extractParseWarnings(data: unknown): ParseWarning[] {
  if (!data || typeof data !== "object") return [];
  const raw = (data as { warnings?: unknown }).warnings;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (w): w is ParseWarning =>
      typeof w === "object" &&
      w !== null &&
      typeof (w as ParseWarning).line === "number" &&
      typeof (w as ParseWarning).mon === "string" &&
      typeof (w as ParseWarning).reason === "string",
  );
}

function normalizeCourseKey(name: string): string {
  return name.trim().toLowerCase();
}

function parseLanNumber(raw: string | number | null | undefined): number {
  const n = Number(String(raw ?? "").trim());
  return Number.isFinite(n) ? n : 0;
}

/**
 * Đếm số dòng dữ liệu hợp lệ trong chuỗi bảng điểm vừa dán theo đúng điều kiện
 * lọc của backend: tách bằng "\n", mỗi dòng tách bằng "\t" có ít nhất 9 ô và
 * ô đầu tiên là số nguyên (không đếm dòng tiêu đề, dòng trống hay dòng rác).
 */
function countTranscriptDataRows(text: string): number {
  let count = 0;
  for (const line of text.split("\n")) {
    const cols = line.split("\t");
    if (cols.length < 9) continue;
    if (cols[0].trim() === "" || !Number.isInteger(Number(cols[0]))) continue;
    count += 1;
  }
  return count;
}

export default function DashboardGpaPage() {
  // Nội dung đang nhập/dán ở lần hiện tại
  const [pasteInput, setPasteInput] = useState("");
  // Số lần đã dán và phân tích thành công
  const [pasteCount, setPasteCount] = useState(0);
  // Ghi nhớ số tín chỉ đã nhập theo tên môn để giữ lại khi dán thêm bảng điểm mới
  const [tinChiTheoMon, setTinChiTheoMon] = useState<Record<string, string>>(
    {},
  );

  const [rows, setRows] = useState<GpaCourseRow[]>([]);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, GpaRowError>>({});
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);

  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [parseWarnings, setParseWarnings] = useState<ParseWarning[]>([]);
  const [duplicateCourses, setDuplicateCourses] = useState<string[]>([]);
  const [excludedRowCount, setExcludedRowCount] = useState(0);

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
  const [targetGpa, setTargetGpa] = useState(3.6);
  // Lỗi tải dữ liệu đã lưu từ server; loadKey tăng lên để "Thử lại"
  const [loadError, setLoadError] = useState(false);
  const [loadKey, setLoadKey] = useState(0);
  const [loading, setLoading] = useState(true);

  // Chương trình đào tạo đã nhập (rỗng nếu chưa nhập hoặc lỗi tải: khi đó không gợi ý, không báo lỗi)
  const [curriculum, setCurriculum] = useState<CurriculumCourse[]>([]);
  const [program, setProgram] = useState<CurriculumSummary | null>(null);
  // Bảng điểm trên màn hình đã thay đổi nhưng chưa bấm Lưu
  const [unsaved, setUnsaved] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCurriculum()
      .then((data) => { if (active) { setCurriculum(data.courses); setProgram(data.summary); } })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // Tên môn đã chuẩn hóa -> môn trong chương trình; danh sách tên (không trùng) cho <datalist>
  const curriculumByName = useMemo(() => {
    const map = new Map<string, CurriculumCourse>();
    for (const course of curriculum) map.set(normalizeCourseName(course.name), course);
    return map;
  }, [curriculum]);
  const suggestionNames = useMemo(
    () => Array.from(new Set(curriculum.map((course) => course.name))),
    [curriculum],
  );

  // Giữ bản mới nhất của rows để "Thử lại" không ghi đè các dòng người dùng đã nhập
  const rowsRef = useRef<GpaCourseRow[]>([]);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  // Tự động tải bảng điểm đã lưu và GPA tóm tắt từ server khi vào trang
  useEffect(() => {
    let cancelled = false;

    async function loadSnapshotAndSummary() {
      const [snapshotRes, summaryRes] = await Promise.allSettled([
        apiFetch<GetSnapShotResponse>("/grades/getSnapShot", { method: "GET" }),
        apiFetch<GradesSummaryResponse>("/grades/summary", { method: "GET" }),
      ]);
      if (cancelled) return;
      // Bảng đang có dòng người dùng nhập: summary đã lưu không phải kết quả của bảng này
      const keepsUserRows = rowsRef.current.length > 0;

      setLoading(false);
      setLoadError(
        snapshotRes.status === "rejected" || summaryRes.status === "rejected",
      );

      if (snapshotRes.status === "fulfilled") {
        const savedCourses = Array.isArray(snapshotRes.value?.courses)
          ? snapshotRes.value.courses
          : [];
        // Bảng đã có dòng (người dùng nhập dở) thì không ghi đè
        if (savedCourses.length > 0 && !keepsUserRows) {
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
          setIsResultStale(keepsUserRows);
        }
      }
    }

    loadSnapshotAndSummary();
    return () => {
      cancelled = true;
    };
  }, [loadKey]);

  /**
   * Kiểm tra toàn bộ danh sách môn bằng hàm validateRow(row) dùng chung cho cả
   * nút Tính GPA và nút Lưu bảng điểm.
   */
  function validateAllRows(): {
    saveCourses: SaveSnapshotCoursePayload[];
    gpaCourses: { mon: string; diemChu: string; tinChi: number }[];
    totalCredits: number;
    errorMessage: string | null;
  } {
    if (rows.length === 0) {
      return {
        saveCourses: [],
        gpaCourses: [],
        totalCredits: 0,
        errorMessage:
          "Vui lòng phân tích bảng điểm hoặc thêm ít nhất 1 môn học.",
      };
    }

    if (rows.length > 100) {
      return {
        saveCourses: [],
        gpaCourses: [],
        totalCredits: 0,
        errorMessage: "Danh sách không được vượt quá 100 môn học.",
      };
    }

    const nextRowErrors: Record<string, GpaRowError> = {};
    const errorLines: string[] = [];
    const saveCourses: SaveSnapshotCoursePayload[] = [];
    const gpaCourses: { mon: string; diemChu: string; tinChi: number }[] = [];
    let totalCredits = 0;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const err = validateRow(row);

      if (Object.keys(err).length > 0) {
        nextRowErrors[row.id] = err;
        const displayName = row.mon.trim() || "chưa có tên môn";
        errorLines.push(
          `Môn thứ ${i + 1} (${displayName}): ${formatRowErrorReasons(err)}`,
        );
      } else {
        const cleanName = row.mon.trim();
        const tp1 = parseScore0To10(row.tp1Input)!;
        const tp2 = parseScore0To10(row.tp2Input)!;
        const diemThi = parseScore0To10(row.diemThiInput)!;
        const tinChi = Number(row.tinChiInput.trim());

        const dqt = round1(0.7 * tp1 + 0.3 * tp2);
        const hp = round1(0.3 * dqt + 0.7 * diemThi);
        const diemChu = score10ToLetter(hp);

        totalCredits += tinChi;
        saveCourses.push({
          namHoc: row.namHoc.trim(),
          hocKy: Number(row.hocKyInput.trim()),
          mon: cleanName,
          lan: Number(row.lanInput.trim()),
          tp1,
          tp2,
          diemThi,
          tinChi,
        });
        gpaCourses.push({
          mon: cleanName,
          diemChu,
          tinChi,
        });
      }
    }

    if (errorLines.length > 0) {
      setRowErrors(nextRowErrors);
      setHighlightedRowId(null);
      return {
        saveCourses: [],
        gpaCourses: [],
        totalCredits: 0,
        errorMessage: errorLines.join("\n"),
      };
    }

    setRowErrors({});
    setHighlightedRowId(null);
    return { saveCourses, gpaCourses, totalCredits, errorMessage: null };
  }

  async function handleParseTranscript(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (parsing) return;
    setParseError(null);
    setParseNotice(null);
    setParseWarnings([]);
    setDuplicateCourses([]);
    setExcludedRowCount(0);
    setGpaError(null);
    setSaveError(null);
    setSaveNotice(null);

    const newChunk = pasteInput.trim();
    if (!newChunk) {
      setParseError(
        pasteCount > 0 || rows.length > 0
          ? "Vui lòng dán thêm phần bảng điểm mới vào ô trên rồi bấm Phân tích."
          : "Vui lòng dán nội dung bảng điểm trước khi phân tích.",
      );
      return;
    }

    const soDongDuLieu = countTranscriptDataRows(newChunk);
    setParsing(true);
    try {
      // Chỉ gửi phần text vừa dán lên backend, sau đó gộp vào danh sách môn hiện có
      const data = await apiFetch<ParseGradesResponse>("/grades/parse", {
        method: "POST",
        body: { text: newChunk },
      });

      const parsedCourses = Array.isArray(data?.courses) ? data.courses : [];
      const nextRows = [...rows];
      const indexByKey = new Map<string, number>();

      for (let i = 0; i < nextRows.length; i++) {
        const key = normalizeCourseKey(nextRows[i].mon);
        if (!key) continue;
        const prevIdx = indexByKey.get(key);
        if (
          prevIdx === undefined ||
          parseLanNumber(nextRows[i].lanInput) >
            parseLanNumber(nextRows[prevIdx].lanInput)
        ) {
          indexByKey.set(key, i);
        }
      }

      const batchStamp = Date.now();
      let addedCount = 0;
      let updatedCount = 0;
      const duplicateNames: string[] = [];
      const seenDuplicateKeys = new Set<string>();
      const replacedRowIds = new Set<string>();

      for (let idx = 0; idx < parsedCourses.length; idx++) {
        const c = parsedCourses[idx];
        const safeMon = typeof c.mon === "string" ? c.mon : "";
        const trimmedMon = safeMon.trim();
        const key = normalizeCourseKey(safeMon);
        const newLan = parseLanNumber(c.lan);

        const existingIdx = key ? indexByKey.get(key) : undefined;
        if (existingIdx === undefined) {
          const newRow: GpaCourseRow = {
            id: `parsed_${batchStamp}_${idx}_${key}`,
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
            tinChiInput: tinChiTheoMon[trimmedMon] ?? "2",
          };
          nextRows.push(newRow);
          if (key) {
            indexByKey.set(key, nextRows.length - 1);
          }
          addedCount += 1;
        } else {
          const existingRow = nextRows[existingIdx];
          const existingLan = parseLanNumber(existingRow.lanInput);

          if (newLan > existingLan) {
            const keptTinChi =
              existingRow.tinChiInput.trim() !== ""
                ? existingRow.tinChiInput
                : (tinChiTheoMon[trimmedMon] ?? "2");
            nextRows[existingIdx] = {
              id: existingRow.id,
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
              tinChiInput: keptTinChi,
            };
            replacedRowIds.add(existingRow.id);
            updatedCount += 1;
          } else {
            // Cùng lần hoặc lần mới thấp hơn -> trùng, giữ nguyên bản cũ
            if (!seenDuplicateKeys.has(key)) {
              seenDuplicateKeys.add(key);
              duplicateNames.push(trimmedMon || existingRow.mon.trim());
            }
          }
        }
      }

      setPasteInput("");
      setPasteCount((prev) => prev + 1);
      setRows(nextRows);
      setSyncNotice(null);
      if (replacedRowIds.size > 0) {
        setRowErrors((prev) => {
          const next = { ...prev };
          for (const id of replacedRowIds) {
            delete next[id];
          }
          return next;
        });
        if (highlightedRowId && replacedRowIds.has(highlightedRowId)) {
          setHighlightedRowId(null);
        }
      }
      const warnings = extractParseWarnings(data);
      const soBiLoai = soDongDuLieu - parsedCourses.length - warnings.length;
      setParseWarnings(warnings);
      setExcludedRowCount(soBiLoai > 0 ? soBiLoai : 0);
      setDuplicateCourses(duplicateNames);
      if (gpaResult && (addedCount > 0 || updatedCount > 0)) {
        setIsResultStale(true);
      }
      if (addedCount > 0 || updatedCount > 0) setUnsaved(true);

      const baseNotice = `Đã thêm ${addedCount} môn mới, trùng ${duplicateNames.length} môn. Hiện có ${nextRows.length} môn.`;
      setParseNotice(
        updatedCount > 0
          ? `${baseNotice} (Đã cập nhật ${updatedCount} môn có lần thi cao hơn.)`
          : baseNotice,
      );
    } catch (err) {
      if (err instanceof ApiError) {
        const warnings = extractParseWarnings(err.data);
        setParseError(err.message);
        foxyReact("error", "Chưa đọc được bảng điểm.");
        setParseWarnings(warnings);
        if (err.status === 400) {
          const soBiLoai = soDongDuLieu - warnings.length;
          setExcludedRowCount(soBiLoai > 0 ? soBiLoai : 0);
        } else {
          setExcludedRowCount(0);
        }
      } else {
        setParseError("Không thể phân tích bảng điểm. Vui lòng thử lại.");
        foxyReact("error", "Chưa đọc được bảng điểm.");
        setParseWarnings([]);
        setExcludedRowCount(0);
      }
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
    setUnsaved(true);
    if (gpaResult) setIsResultStale(true);
  }

  const [cardCollapsed, setCardCollapsed] = useState(false);
  const autoCollapsedForEditRef = useRef(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        if (window.localStorage.getItem("kma-gpa-card") === "collapsed") {
          setCardCollapsed(true);
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  function toggleCardCollapsed() {
    autoCollapsedForEditRef.current = false;
    setCardCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("kma-gpa-card", next ? "collapsed" : "open");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function handleToggleEditRow(id: string) {
    const target = rows.find((r) => r.id === id);
    const openingEdit = target ? !target.isEditing : false;
    const isDesktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1024px)").matches;

    if (openingEdit && isDesktop && !cardCollapsed) {
      autoCollapsedForEditRef.current = true;
      setCardCollapsed(true);
    } else if (!openingEdit && autoCollapsedForEditRef.current) {
      const othersEditing = rows.some((r) => r.id !== id && r.isEditing);
      if (!othersEditing) {
        autoCollapsedForEditRef.current = false;
        setCardCollapsed(false);
      }
    }

    setRows((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, isEditing: !row.isEditing } : row,
      ),
    );
  }

  function handleChangeRow(
    id: string,
    patchInput: Partial<Omit<GpaCourseRow, "id" | "source">>,
  ) {
    const targetRow = rows.find((r) => r.id === id);
    let patch = patchInput;
    // Môn nhập tay khớp tên với chương trình: điền sẵn tín chỉ nếu ô còn trống hoặc còn giá trị mặc định "2".
    // shortcut: gõ dở một tên trùng môn khác rồi gõ tiếp thì tín chỉ không tự cập nhật lại, sinh viên sửa tay.
    if (targetRow?.source === "manual" && patch.mon !== undefined && patch.tinChiInput === undefined) {
      const hit = curriculumByName.get(normalizeCourseName(patch.mon));
      const current = targetRow.tinChiInput.trim();
      if (hit && hit.credits >= 1 && hit.credits <= 10 && (current === "" || current === "2")) {
        patch = { ...patch, tinChiInput: String(hit.credits) };
      }
    }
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
    setUnsaved(true);
    if (gpaResult) setIsResultStale(true);
  }

  function handleSyncCredits() {
    const missing: string[] = [];
    const invalid: string[] = [];
    const nextCredits = { ...tinChiTheoMon };
    const nextErrors = { ...rowErrors };
    let updated = 0;

    const nextRows = rows.map((row) => {
      const name = row.mon.trim();
      const course = curriculumByName.get(normalizeCourseName(name));
      if (!name || !course) {
        missing.push(name || "(Chưa nhập tên môn)");
        return row;
      }
      const { credits } = course;
      if (!Number.isInteger(credits) || credits < 1 || credits > 10) {
        invalid.push(name);
        return row;
      }
      updated++;
      nextCredits[name] = String(credits);
      if (nextErrors[row.id]?.tinChi) {
        const errors = { ...nextErrors[row.id] };
        delete errors.tinChi;
        if (Object.keys(errors).length) nextErrors[row.id] = errors;
        else delete nextErrors[row.id];
      }
      return { ...row, tinChiInput: nextCredits[name] };
    });

    if (updated > 0) {
      setRows(nextRows);
      setTinChiTheoMon(nextCredits);
      setRowErrors(nextErrors);
      if (highlightedRowId && !nextErrors[highlightedRowId]) setHighlightedRowId(null);
      setGpaError(null);
      setSaveError(null);
      setSaveNotice(null);
      setUnsaved(true);
      if (gpaResult) setIsResultStale(true);
    }

    let message = `Đã cập nhật tín chỉ ${updated} môn theo chương trình. `;
    message += missing.length
      ? `${missing.length} môn không có trong chương trình, giữ nguyên tín chỉ: ${missing.join(", ")}.`
      : "Tất cả các môn đều khớp với chương trình.";
    if (invalid.length) {
      message += ` Giữ nguyên tín chỉ vì số tín chỉ trong chương trình không hợp lệ: ${invalid.join(", ")}.`;
    }
    setSyncNotice(message);
  }

  function handleDeleteRow(id: string) {
    const isLastRow = rows.length === 1 && rows[0].id === id;
    setRows((prev) => prev.filter((row) => row.id !== id));
    if (isLastRow) {
      setSyncNotice(null);
      setExcludedRowCount(0);
    }
    setRowErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (highlightedRowId === id) setHighlightedRowId(null);
    setSaveError(null);
    setSaveNotice(null);
    setUnsaved(true);
    if (gpaResult) setIsResultStale(true);
  }

  // Nút "Xóa hết, dán lại": chỉ xóa trên giao diện, KHÔNG tự xóa dữ liệu đã lưu trên server
  function handleResetAll() {
    setPasteInput("");
    setPasteCount(0);
    setTinChiTheoMon({});
    setRows([]);
    setSyncNotice(null);
    setRowErrors({});
    setHighlightedRowId(null);
    setGpaResult(null);
    setGpaError(null);
    setParseError(null);
    setParseNotice(null);
    setParseWarnings([]);
    setDuplicateCourses([]);
    setExcludedRowCount(0);
    setSaveError(null);
    setSaveNotice(null);
    setIsResultStale(false);
  }

  async function handleSaveSnapshot() {
    if (saving || calculating) return;
    setSaveError(null);
    setSaveNotice(null);
    setGpaError(null);

    const { saveCourses, errorMessage } = validateAllRows();
    if (errorMessage) {
      setSaveError(errorMessage);
      return;
    }

    setSaving(true);
    try {
      const data = await apiFetch<SaveSnapShotResponse>(
        "/grades/saveGradeSnapshot",
        {
          method: "PUT",
          body: { courses: saveCourses },
        },
      );
      setRows((prev) => prev.map((row) => ({ ...row, isEditing: false })));
      setHighlightedRowId(null);
      setSaveNotice(data?.message || "Lưu bảng điểm lên hệ thống thành công.");
      setUnsaved(false);
      foxyReact("saved", "Đã lưu bảng điểm!");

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
      foxyReact("error", "Chưa lưu được bảng điểm.");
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
    setSaveError(null);

    const { gpaCourses, totalCredits, errorMessage } = validateAllRows();
    if (errorMessage) {
      setGpaError(errorMessage);
      return;
    }

    setCalculating(true);
    try {
      const data = await apiFetch<CalcGpaResponse>("/grades/gpa", {
        method: "POST",
        body: { courses: gpaCourses },
      });

      const numericGpa = Number(data?.GPA);
      if (Number.isNaN(numericGpa)) {
        setGpaError("Máy chủ trả về kết quả GPA không hợp lệ.");
        return;
      }

      setGpaResult({
        gpa: numericGpa,
        courseCount: gpaCourses.length,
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
    pasteInput !== "" ||
    pasteCount > 0 ||
    rows.length > 0 ||
    excludedRowCount > 0 ||
    Object.keys(tinChiTheoMon).length > 0;

  // Đối chiếu môn có điểm với chương trình đào tạo (cùng quy tắc chuẩn hóa tên như backend)
  const gradedByKey = new Map<string, string>();
  for (const row of rows) {
    const name = row.mon.trim();
    if (name && row.diemChu.trim() !== "") gradedByKey.set(normalizeCourseName(name), name);
  }
  const unmatchedNames = [...gradedByKey]
    .filter(([key]) => !curriculumByName.has(key))
    .map(([, name]) => name);
  const matchedCount = gradedByKey.size - unmatchedNames.length;

  const activeStep: 1 | 2 | 3 =
    rows.length === 0 ? 1 : gpaResult && !isResultStale ? 3 : 2;

  const remainingCredits = Math.max(
    0,
    programCredits(program, null).total - (gpaResult?.totalCredits ?? 0),
  );
  const targetAdvice = gpaResult
    ? computeGpaTargetAdvice(
        gpaResult.gpa,
        gpaResult.totalCredits,
        remainingCredits,
        targetGpa,
      )
    : null;

  return (
    <>
      <main className="dash-main pg-study pg-study--gpa">
        <div className="dash-stack">
          <StudyPageHeader
            as="h1"
            subtitle="Dán bảng điểm từ cổng đào tạo, kiểm tra các môn, lưu bảng điểm và tính GPA thang 4."
          />

          {/* Chỉ dẫn quy trình 3 bước tuần tự */}
          <ol className="gpa-stepper" aria-label="Quy trình tính GPA gồm 3 bước">
            <li
              className={`gpa-stepper-item ${activeStep === 1 ? "is-active" : "is-done"}`}
              aria-current={activeStep === 1 ? "step" : undefined}
            >
              <span className="gpa-stepper-num">1</span>
              Dán bảng điểm
            </li>
            <li className="gpa-stepper-arrow" aria-hidden="true">
              →
            </li>
            <li
              className={`gpa-stepper-item ${activeStep === 2 ? "is-active" : activeStep === 3 ? "is-done" : ""}`}
              aria-current={activeStep === 2 ? "step" : undefined}
            >
              <span className="gpa-stepper-num">2</span>
              Kiểm tra các môn
            </li>
            <li className="gpa-stepper-arrow" aria-hidden="true">
              →
            </li>
            <li
              className={`gpa-stepper-item ${activeStep === 3 ? "is-active" : ""}`}
              aria-current={activeStep === 3 ? "step" : undefined}
            >
              <span className="gpa-stepper-num">3</span>
              Tính &amp; Lưu
            </li>
          </ol>

          <div className={`gpa-workspace ${cardCollapsed ? "is-card-collapsed" : "is-card-open"}`}>
            {/* Dải kết quả thu gọn (chỉ hiện >=1024px khi thẻ kết quả thu gọn) */}
            <div
              className="dash-card gpa-result-strip"
              role="region"
              aria-label="Tóm tắt kết quả GPA"
            >
              <div className="gpa-result-strip-info">
                <strong className="gpa-result-strip-score dash-num">
                  GPA {gpaResult ? gpaResult.gpa.toFixed(2) : "—"} / 4
                </strong>
                {gpaResult && (
                  <span className="gpa-result-strip-rank">
                    {gpaResult.gpa >= 3.6
                      ? "Xuất sắc"
                      : gpaResult.gpa >= 3.2
                        ? "Giỏi"
                        : gpaResult.gpa >= 2.5
                          ? "Khá"
                          : "Trung bình"}
                  </span>
                )}
                <span className="gpa-result-strip-meta dash-num">
                  · Mục tiêu {targetGpa.toFixed(2)}
                </span>
                {isResultStale && gpaResult && (
                  <span className="gpa-result-strip-stale" role="status">
                    <AlertTriangle size={13} strokeWidth={2.5} aria-hidden="true" />
                    Chưa cập nhật
                  </span>
                )}
              </div>
              <div className="gpa-result-strip-acts">
                <button
                  type="button"
                  className="dash-btn dash-btn--primary gpa-btn gpa-btn--primary"
                  onClick={handleCalculateGpa}
                  disabled={calculating || saving || rows.length === 0}
                  aria-busy={calculating}
                >
                  <Calculator size={15} strokeWidth={2.5} aria-hidden="true" />
                  {calculating ? "Đang tính..." : "Tính GPA"}
                </button>
                <button
                  type="button"
                  className="dash-btn gpa-btn gpa-btn--save"
                  onClick={handleSaveSnapshot}
                  disabled={saving || calculating || rows.length === 0}
                  aria-busy={saving}
                >
                  <Save size={15} strokeWidth={2.5} aria-hidden="true" />
                  {saving ? "Đang lưu..." : "Lưu bảng điểm"}
                </button>
                <button
                  type="button"
                  className="dash-btn gpa-btn gpa-collapse-btn"
                  aria-expanded={!cardCollapsed}
                  aria-controls="gpa-result-panel"
                  onClick={toggleCardCollapsed}
                >
                  Mở rộng
                  <ChevronDown size={15} strokeWidth={2.5} aria-hidden="true" />
                </button>
              </div>
            </div>
            {/* Bước 1: Dán bảng điểm nối tiếp gọi POST /grades/parse */}
            <form
              className={`dash-card dash-stack gpa-step-card gpa-step-paste gpa-paste-form ${activeStep === 1 ? "is-active" : ""}`}
              onSubmit={handleParseTranscript}
            >
              <span
                className={`gpa-step-tag ${activeStep === 1 ? "is-active" : ""}`}
              >
                1 · DÁN BẢNG ĐIỂM
              </span>

              <div className="dash-card-head gpa-card-head">
                <h2 className="dash-card-title">
                  <ClipboardPaste size={18} strokeWidth={2.5} aria-hidden="true" />
                  Dán bảng điểm từ cổng đào tạo
                </h2>
                <div className="gpa-meta-badges">
                  <span className="gpa-meta-chip gpa-meta-chip--gold">
                    Đã dán {pasteCount} lần
                  </span>
                  <span className="gpa-meta-chip gpa-meta-chip--pink">
                    Đang có {rows.length} môn
                  </span>
                </div>
              </div>

              <label className="dash-field">
                <span className="dash-label">
                  {pasteCount > 0 || rows.length > 0
                    ? "Dán thêm trang bảng điểm tiếp theo — hệ thống sẽ gộp vào danh sách môn hiện có và giữ nguyên các môn/tín chỉ bạn đã có"
                    : "Sao chép bảng điểm (dạng bảng cách nhau bởi phím Tab) và dán vào ô dưới đây. Có thể dán nhiều lần cho nhiều trang."}
                </span>
                <textarea
                  className="dash-input gpa-textarea"
                  rows={4}
                  placeholder={
                    pasteCount > 0 || rows.length > 0
                      ? "Dán thêm phần bảng điểm tiếp theo vào đây..."
                      : "Dán các dòng bảng điểm từ hệ thống đào tạo KMA vào đây..."
                  }
                  value={pasteInput}
                  onChange={(e) => {
                    setPasteInput(e.target.value);
                    if (parseError) setParseError(null);
                    if (parseWarnings.length > 0) setParseWarnings([]);
                    if (duplicateCourses.length > 0) setDuplicateCourses([]);
                  }}
                  disabled={parsing}
                />
              </label>

              {loadError && (
                <div role="alert" className="gpa-banner gpa-banner--error">
                  <AlertCircle size={16} strokeWidth={2.4} aria-hidden="true" />
                  <div className="gpa-banner-body">
                    <span>Không tải được bảng điểm đã lưu.</span>
                    <button
                      type="button"
                      className="dash-btn dash-btn--sm"
                      onClick={() => {
                        setLoading(true);
                        setLoadKey((k) => k + 1);
                      }}
                      disabled={loading}
                    >
                      Thử lại
                    </button>
                  </div>
                </div>
              )}

              {parseError && (
                <div role="alert" className="gpa-banner gpa-banner--error">
                  <AlertCircle size={16} strokeWidth={2.4} aria-hidden="true" />
                  <span>{parseError}</span>
                </div>
              )}

              {parseWarnings.length > 0 && (
                <div role="status" className="gpa-banner gpa-banner--warn">
                  <AlertTriangle size={16} strokeWidth={2.4} aria-hidden="true" />
                  <div className="gpa-banner-body">
                    <strong>
                      Bỏ qua {parseWarnings.length} dòng có điểm không hợp lệ
                    </strong>
                    <ul className="gpa-banner-list">
                      {parseWarnings.slice(0, 3).map((w, idx) => (
                        <li key={`${w.line}_${w.mon}_${idx}`}>
                          Dòng {w.line} – {w.mon}: {w.reason}
                        </li>
                      ))}
                    </ul>
                    {parseWarnings.length > 3 && (
                      <span className="gpa-banner-more">
                        và {parseWarnings.length - 3} dòng khác
                      </span>
                    )}
                  </div>
                </div>
              )}

              {duplicateCourses.length > 0 && (
                <div role="status" className="gpa-banner gpa-banner--warn">
                  <AlertTriangle size={16} strokeWidth={2.4} aria-hidden="true" />
                  <div className="gpa-banner-body">
                    <strong>
                      Có {duplicateCourses.length} môn đã có sẵn, đã giữ bản cũ
                    </strong>
                    <ul className="gpa-banner-list">
                      {duplicateCourses.slice(0, 5).map((mon, idx) => (
                        <li key={`${mon}_${idx}`}>{mon}</li>
                      ))}
                    </ul>
                    {duplicateCourses.length > 5 && (
                      <span className="gpa-banner-more">
                        và {duplicateCourses.length - 5} môn khác
                      </span>
                    )}
                  </div>
                </div>
              )}

              {excludedRowCount > 0 && (
                <div role="status" className="gpa-banner gpa-banner--info">
                  <Info size={16} strokeWidth={2.4} aria-hidden="true" />
                  <div className="gpa-banner-body">
                    <strong>{excludedRowCount} dòng không tính vào GPA</strong>
                    <span>
                      Hệ thống chỉ tính môn đã có điểm thi và loại các dòng: môn
                      Giáo dục thể chất, môn chưa có điểm thi, môn điểm F, và
                      các lần học cũ khi môn đã được học lại (giữ lần cao nhất).
                    </span>
                  </div>
                </div>
              )}

              {parseNotice && (
                <div role="status" className="gpa-banner gpa-banner--success">
                  <FileSpreadsheet
                    size={16}
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                  <span>{parseNotice}</span>
                </div>
              )}

              {/* Gợi ý tên môn từ chương trình đào tạo cho ô nhập tay */}
              <datalist id="gpa-course-names">
                {suggestionNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>

              {curriculum.length > 0 && gradedByKey.size > 0 && (
                <div role="status" className="gpa-banner gpa-banner--info">
                  <Info size={16} strokeWidth={2.4} aria-hidden="true" />
                  <div className="gpa-banner-body">
                    <strong>
                      Khớp chương trình: {matchedCount} / {gradedByKey.size} môn có điểm
                    </strong>
                    {unmatchedNames.length > 0 && (
                      <>
                        <span>Chưa thấy trong chương trình đào tạo (sửa tên cho giống chương trình):</span>
                        <ul className="gpa-banner-list">
                          {unmatchedNames.slice(0, 5).map((name) => (
                            <li key={name}>{name}</li>
                          ))}
                        </ul>
                        {unmatchedNames.length > 5 && (
                          <span className="gpa-banner-more">
                            và {unmatchedNames.length - 5} môn khác
                          </span>
                        )}
                      </>
                    )}
                    {unsaved && (
                      <span>Bấm Lưu bảng điểm để cập nhật tiến độ chương trình.</span>
                    )}
                  </div>
                </div>
              )}

              <div className="gpa-paste-actions">
                {hasAnyData && (
                  <button
                    type="button"
                    className="dash-btn dash-btn--sm gpa-btn gpa-btn--danger"
                    onClick={handleResetAll}
                    disabled={parsing || calculating || saving}
                  >
                    <RotateCcw size={14} strokeWidth={2.5} aria-hidden="true" />
                    Xóa hết, dán lại
                  </button>
                )}
                <button
                  type="submit"
                  className="dash-btn gpa-btn"
                  disabled={parsing}
                  aria-busy={parsing}
                >
                  <Sparkles size={15} strokeWidth={2.5} aria-hidden="true" />
                  {parsing
                    ? "Đang phân tích..."
                    : pasteCount > 0 || rows.length > 0
                      ? "Nối thêm & Phân tích"
                      : "Phân tích"}
                </button>
              </div>
            </form>

            {/* Bước 2: Bảng môn học chi tiết + nút Sửa/Xóa ở từng dòng */}
            {loading && rows.length === 0 ? (
              <DataSkeleton variant="table" count={3} />
            ) : (
            <GpaTable
              rows={rows}
              rowErrors={rowErrors}
              highlightedRowId={highlightedRowId}
              onChangeRow={handleChangeRow}
              onToggleEditRow={handleToggleEditRow}
              onAddManualRow={handleAddManualRow}
              onDeleteRow={handleDeleteRow}
              onClearAll={handleResetAll}
              onSyncCredits={curriculumByName.size ? handleSyncCredits : undefined}
              syncNotice={syncNotice}
              isActiveStep={activeStep === 2}
              duplicateCourses={duplicateCourses}
              courseListId={suggestionNames.length > 0 ? "gpa-course-names" : undefined}
            />
            )}

            {/* Cột phải (>=1024px sticky khi mở; ẩn vào dải trên khi thu gọn) */}
            <aside className="gpa-rail" id="gpa-result-panel" aria-label="Kết quả GPA và quy đổi điểm">
              <section
                className={`dash-card study-gpa-result gpa-step-card gpa-result-card ${activeStep === 3 ? "is-active" : ""}`}
                aria-labelledby="gpa-step-3-title"
              >
                <span
                  className={`gpa-step-tag ${activeStep === 3 ? "is-active" : ""}`}
                >
                  3 · TÍNH &amp; LƯU
                </span>

                <div className="gpa-result-head-row">
                  <h2 id="gpa-step-3-title" className="dash-card-title">
                    <Calculator size={18} strokeWidth={2.5} aria-hidden="true" />
                    Kết quả GPA
                  </h2>
                  <button
                    type="button"
                    className="dash-btn dash-btn--sm gpa-btn gpa-collapse-btn"
                    aria-expanded={!cardCollapsed}
                    aria-controls="gpa-result-panel"
                    onClick={toggleCardCollapsed}
                  >
                    Thu gọn
                    <ChevronUp size={14} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>

                <div className="gpa-result-hero">
                  <div className="gpa-result-kicker">GPA thang 4.00</div>
                  <div className="gpa-result-score">
                    <strong>
                      {gpaResult ? gpaResult.gpa.toFixed(2) : "—"}
                    </strong>
                    <small>/ 4.00</small>
                  </div>
                  <p className="gpa-result-stats">
                    {gpaResult
                      ? `${gpaResult.courseCount} môn · ${gpaResult.totalCredits} TC`
                      : `${rows.length} môn trong danh sách`}
                  </p>
                </div>

                {isResultStale && gpaResult && (
                  <p role="status" className="gpa-result-stale">
                    <AlertTriangle
                      size={15}
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                    <span>
                      Bảng điểm vừa thay đổi — nhấn &ldquo;Tính GPA&rdquo; để
                      cập nhật kết quả mới.
                    </span>
                  </p>
                )}

                <div className="gpa-result-actions">
                  <button
                    type="button"
                    className="dash-btn dash-btn--primary gpa-btn gpa-btn--primary"
                    onClick={handleCalculateGpa}
                    disabled={calculating || saving || rows.length === 0}
                    aria-busy={calculating}
                  >
                    <Calculator size={15} strokeWidth={2.5} aria-hidden="true" />
                    {calculating ? "Đang tính..." : "Tính GPA"}
                  </button>

                  <button
                    type="button"
                    className="dash-btn gpa-btn gpa-btn--save"
                    onClick={handleSaveSnapshot}
                    disabled={saving || calculating || rows.length === 0}
                    aria-busy={saving}
                  >
                    <Save size={15} strokeWidth={2.5} aria-hidden="true" />
                    {saving ? "Đang lưu..." : "Lưu bảng điểm"}
                  </button>
                </div>

                {saveNotice && (
                  <div role="status" className="gpa-banner gpa-banner--success">
                    <CheckCircle2
                      size={15}
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                    <span>{saveNotice}</span>
                  </div>
                )}

                {(saveError || gpaError) &&
                  (() => {
                    const activeError = saveError ?? gpaError ?? "";
                    const lines = activeError.split("\n").filter(Boolean);
                    return (
                      <div role="alert" className="gpa-banner gpa-banner--error">
                        <AlertCircle
                          size={15}
                          strokeWidth={2.5}
                          aria-hidden="true"
                        />
                        {lines.length > 1 ? (
                          <ul className="gpa-banner-list">
                            {lines.map((line, idx) => (
                              <li key={idx}>{line}</li>
                            ))}
                          </ul>
                        ) : (
                          <span>{activeError}</span>
                        )}
                      </div>
                    );
                  })()}

                {/* Mục tiêu GPA gọn (dùng đúng công thức GpaTargetCard) */}
                <div className="gpa-goal-box">
                  <div className="gpa-goal-head">
                    <label
                      htmlFor="gpa-target-input"
                      className="gpa-goal-label"
                    >
                      <Target size={15} strokeWidth={2.5} aria-hidden="true" />
                      Mục tiêu GPA
                    </label>
                    <input
                      id="gpa-target-input"
                      type="number"
                      min={2.0}
                      max={4.0}
                      step={0.05}
                      className="gpa-goal-input"
                      value={targetGpa}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTargetGpa(
                          Math.max(
                            0,
                            Math.min(4, Number.isNaN(val) ? 3.2 : val),
                          ),
                        );
                      }}
                    />
                  </div>
                  {targetAdvice ? (
                    <p
                      className={`gpa-goal-hint ${targetAdvice.isWarn ? "gpa-goal-hint--warn" : "gpa-goal-hint--ok"}`}
                    >
                      {targetAdvice.shortHint}
                    </p>
                  ) : (
                    <p className="gpa-goal-hint">
                      Điền đủ tín chỉ (1–10) rồi bấm <strong>Tính GPA</strong>{" "}
                      để xem điểm cần đạt cho mục tiêu {targetGpa.toFixed(2)}.
                    </p>
                  )}
                </div>
              </section>

              {/* Khối gập mặc định đóng: Quy đổi điểm */}
              <details className="gpa-rules-details">
                <summary className="gpa-rules-summary">
                  <span>Quy đổi điểm</span>
                  <ChevronDown
                    size={17}
                    strokeWidth={2.6}
                    className="gpa-rules-chevron"
                    aria-hidden="true"
                  />
                </summary>
                <div className="gpa-rules-grid">
                  {GPA_REFERENCE_RULES.map((rule) => (
                    <span key={rule.letter} className="gpa-rule-item">
                      <strong
                        className={`gpa-grade-chip gpa-grade-chip--${getLetterGradeTier(rule.letter)}`}
                      >
                        {rule.letter}
                      </strong>
                      <span>
                        ≥ {rule.minScore10.toFixed(1)} → {rule.score4.toFixed(1)}
                      </span>
                    </span>
                  ))}
                </div>
              </details>
            </aside>
          </div>
        </div>
      </main>

      {/* Thanh cố định ở đáy điện thoại (<768px) */}
      <div
        className="gpa-mobile-bar"
        role="region"
        aria-label="Thanh thao tác nhanh GPA"
      >
        <div className="gpa-mobile-bar-score">
          <span>{isResultStale && gpaResult ? "GPA cũ" : "GPA"}</span>
          <strong>{gpaResult ? gpaResult.gpa.toFixed(2) : "—"}</strong>
        </div>
        <div className="gpa-mobile-bar-acts">
          <button
            type="button"
            className="dash-btn dash-btn--primary gpa-btn gpa-btn--primary"
            onClick={handleCalculateGpa}
            disabled={calculating || saving || rows.length === 0}
            aria-busy={calculating}
          >
            {calculating ? "Đang tính..." : "Tính"}
          </button>
          <button
            type="button"
            className="dash-btn gpa-btn gpa-btn--save"
            onClick={handleSaveSnapshot}
            disabled={saving || calculating || rows.length === 0}
            aria-busy={saving}
          >
            {saving ? "Đang lưu..." : "Lưu"}
          </button>
        </div>
      </div>

      <ScrollTopButton />
    </>
  );
}
