import * as cheerio from "cheerio";

// Một buổi học lặp lại hằng tuần trong một khoảng ngày (đọc từ trang "Thời khóa biểu sinh viên" của qldt)
export interface ClassSession {
  subjectName: string; // "Học máy và ứng dụng"
  subjectCode: string | null; // "CTKT10.1"
  weekday: number; // 2 = Thứ 2 ... 7 = Thứ 7, 8 = Chủ nhật
  startPeriod: number; // tiết bắt đầu (1–16)
  endPeriod: number; // tiết kết thúc
  room: string | null;
  teacher: string | null;
  startDate: string; // "2027-04-19" (YYYY-MM-DD)
  endDate: string;
}

export interface ScheduleParseResult {
  sessions: ClassSession[];
  skipped: number; // số buổi/dòng không đọc được, bị bỏ qua
}

// Vị trí cột trong bảng qldt (kiểu hiển thị "theo học phần"):
// STT | Lớp học phần | Học phần | Thời gian | Địa điểm | Giảng viên | Sĩ số | ...
const COL_NAME = 1;
const COL_CODE = 2;
const COL_TIME = 3;
const COL_PLACE = 4;
const COL_TEACHER = 5;
const MAX_TABLES = 50; // trang qldt thật chỉ có vài bảng

// "19/04/2027" -> "2027-04-19"; ngày không có thật (vd 31/02) thì trả null
function toIsoDate(text: string): string | null {
  const match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T00:00:00Z`);
  // new Date tự "cuộn" 31/02 thành 03/03, nên so lại để phát hiện ngày sai
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
  return iso;
}

// "Thứ 2" -> 2, "CN" -> 8
function toWeekday(text: string): number | null {
  if (/^CN$/i.test(text)) return 8;
  const n = Number(text);
  return Number.isInteger(n) && n >= 2 && n <= 7 ? n : null;
}

// Bỏ đuôi mã lớp: "Học máy và ứng dụng-2-26 (C901)" -> "Học máy và ứng dụng"
export function cleanSubjectName(text: string): string {
  return text
    .replace(/-\d+-\d+(\s*\([^)]*\))?\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

// ---- Tách bảng thành các hàng, mỗi hàng là mảng ô (chữ thuần) ----

// Nội dung dán là HTML: tìm bảng có cột "Thời gian", đổi <br> thành xuống dòng rồi lấy chữ
function rowsFromHtml(html: string): string[][] {
  const $ = cheerio.load(html);
  const table = $("table")
    .filter((_, el) => $(el).find("tr").first().text().includes("Thời gian"))
    .first();
  const rows: string[][] = [];
  table.find("tr").each((_, tr) => {
    const cells: string[] = [];
    $(tr)
      .children("td, th")
      .each((_, td) => {
        $(td).find("br").replaceWith("\n");
        cells.push($(td).text());
      });
    rows.push(cells);
  });
  return rows;
}

// Nội dung dán là chữ (Ctrl+A, Ctrl+C trên Chrome): ô cách nhau bằng tab,
// nhưng ô "Thời gian"/"Địa điểm" có nhiều dòng, nên một hàng bảng trải trên nhiều dòng chữ.
// Hàng mới bắt đầu ở dòng có dạng "<số thứ tự><tab>".
function rowsFromText(text: string): string[][] {
  const rowTexts: string[] = [];
  let current: string | null = null;
  for (const line of text.replace(/\r/g, "").split("\n")) {
    if (/^\d+\t/.test(line)) {
      if (current !== null) rowTexts.push(current);
      current = line;
    } else if (current !== null) {
      current += "\n" + line; // dòng tiếp theo của ô nhiều dòng
    }
  }
  if (current !== null) rowTexts.push(current);
  return rowTexts.map((row) => row.split("\t"));
}

// ---- Đọc ô "Địa điểm" ----
// Ví dụ:  "(1,2)\n604-TA1\n(3)\n[T3] [T5] 604-TA1\n[T6] 404-TA1"
// nghĩa là: đợt 1,2 học phòng 604; đợt 3 thì thứ 3, thứ 5 ở 604 còn thứ 6 ở 404.
interface PlaceEntry {
  weekdays: number[]; // rỗng = áp dụng mọi thứ
  room: string;
}
interface PlaceGroup {
  blocks: number[]; // rỗng = áp dụng mọi đợt
  entries: PlaceEntry[];
}

function parsePlace(cell: string): PlaceGroup[] {
  const groups: PlaceGroup[] = [{ blocks: [], entries: [] }];
  for (const rawLine of cell.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const blockMatch = line.match(/^\(([\d,\s]+)\)$/);
    if (blockMatch) {
      groups.push({ blocks: blockMatch[1].split(",").map(Number), entries: [] });
      continue;
    }
    const weekdays = [...line.matchAll(/\[T(\d|CN)\]/gi)]
      .map((m) => toWeekday(m[1]))
      .filter((d): d is number => d !== null);
    const room = line.replace(/\[T(\d|CN)\]/gi, "").trim();
    if (room) groups[groups.length - 1].entries.push({ weekdays, room });
  }
  return groups.filter((g) => g.entries.length > 0);
}

function findRoom(groups: PlaceGroup[], block: number, weekday: number): string | null {
  const group =
    groups.find((g) => g.blocks.includes(block)) ?? groups.find((g) => g.blocks.length === 0);
  if (!group) return null;
  const entry =
    group.entries.find((e) => e.weekdays.includes(weekday)) ??
    group.entries.find((e) => e.weekdays.length === 0) ??
    group.entries[0];
  return entry.room;
}

// ---- Đọc một hàng môn học thành các buổi học ----
function parseRow(cells: string[], result: ScheduleParseResult) {
  const timeCell = cells[COL_TIME] ?? "";
  if (!timeCell.includes("Từ")) return; // hàng tiêu đề / hàng "Tổng": không phải môn học

  const subjectName = cleanSubjectName(cells[COL_NAME] ?? "");
  if (!subjectName) {
    result.skipped++;
    return;
  }
  const subjectCode = (cells[COL_CODE] ?? "").trim() || null;
  const teacher = (cells[COL_TEACHER] ?? "").trim() || null;
  const places = parsePlace(cells[COL_PLACE] ?? "");

  // Ô "Thời gian": "Từ 19/04/2027 đến 25/04/2027: (1)" mở một đợt, các dòng "Thứ 2 tiết 1,2,3 (LT)" thuộc đợt đó
  let block: { start: string; end: string; index: number } | null = null;
  for (const rawLine of timeCell.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    const blockMatch = line.match(/^Từ (\S+) đến (\S+):\s*\((\d+)\)/);
    if (blockMatch) {
      const start = toIsoDate(blockMatch[1]);
      const end = toIsoDate(blockMatch[2]);
      block = start && end && start <= end ? { start, end, index: Number(blockMatch[3]) } : null;
      if (!block) result.skipped++; // đợt có ngày sai: các buổi bên dưới cũng bị bỏ
      continue;
    }

    const dayMatch = line.match(/^Thứ\s*(\d|CN)\s*tiết\s*([\d,\s]+)/i);
    if (!dayMatch || !block) {
      result.skipped++;
      continue;
    }
    const weekday = toWeekday(dayMatch[1]);
    // Set bỏ tiết trùng, nên tối đa 16 phần tử (Math.min(...) không bị tràn với chuỗi rác dài)
    const periods = [...new Set(dayMatch[2].split(",").map((p) => Number(p.trim())))].filter(
      (p) => Number.isInteger(p) && p >= 1 && p <= 16,
    );
    if (weekday === null || periods.length === 0) {
      result.skipped++;
      continue;
    }
    result.sessions.push({
      subjectName,
      subjectCode,
      weekday,
      startPeriod: Math.min(...periods),
      endPeriod: Math.max(...periods),
      room: findRoom(places, block.index, weekday),
      teacher,
      startDate: block.start,
      endDate: block.end,
    });
  }
}

// Hàm chính: nhận nội dung sinh viên dán (HTML hoặc chữ), trả danh sách buổi học.
// Không throw: dòng hỏng chỉ tăng skipped; không đọc được gì thì sessions rỗng.
export function parseSchedule(input: string): ScheduleParseResult {
  const result: ScheduleParseResult = { sessions: [], skipped: 0 };
  // Chặn HTML có hàng nghìn bảng lồng nhau: cheerio phải duyệt cây con của từng bảng, rất chậm
  if ((input.match(/<table/gi) ?? []).length > MAX_TABLES) return result;
  const rows = /<table/i.test(input) ? rowsFromHtml(input) : rowsFromText(input);
  for (const cells of rows) parseRow(cells, result);
  return result;
}
