import * as cheerio from "cheerio";

// Một môn trong chương trình đào tạo (trang "Chương trình đào tạo" CourseByFieldTree.aspx của qldt)
export interface CurriculumCourse {
  blockName: string; // khối kiến thức, vd "CNTT-Chuyên ngành (33TC)"
  courseCode: string; // "CTKT10.1"
  courseName: string; // "Học máy và ứng dụng"
  credits: number;
  isElective: boolean; // thuộc nhóm tự chọn / lựa chọn
  semester: number | null; // học kỳ gợi ý (trang qldt thường để trống)
}

export interface CurriculumParseResult {
  courses: CurriculumCourse[];
  skipped: number;
}

// Vị trí cột: STT | Khối kiến thức | Mã học phần | Tên học phần | Số TC | LT | TH | BT | Học kỳ
const COL_BLOCK = 1;
const COL_CODE = 2;
const COL_NAME = 3;
const COL_CREDITS = 4;
const COL_SEMESTER = 8;
const MAX_TABLES = 50; // trang qldt thật chỉ có vài bảng

function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

// "--> chuyên ngành - tự chọn 1 (3TC) (Bắt buộc)" -> "chuyên ngành - tự chọn 1 (3TC)"
function cleanBlockName(text: string): string {
  return collapseSpaces(text.replace(/^-->\s*/, "").replace(/\((Bắt buộc|Tự chọn)\)\s*$/i, ""));
}

function rowsFromHtml(html: string): string[][] {
  const $ = cheerio.load(html);
  const table = $("table")
    .filter((_, el) => $(el).find("tr").first().text().includes("Mã học phần"))
    .first();
  const rows: string[][] = [];
  table.find("tr").each((_, tr) => {
    rows.push(
      $(tr)
        .children("td, th")
        .map((_, td) => $(td).text())
        .get(),
    );
  });
  return rows;
}

// Chữ dán từ Chrome: mỗi hàng bảng một dòng, ô cách nhau bằng tab
function rowsFromText(text: string): string[][] {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.split("\t"));
}

// Hàm chính: không throw; hàng hỏng tăng skipped, môn trùng mã chỉ giữ lần đầu
export function parseCurriculum(input: string): CurriculumParseResult {
  const result: CurriculumParseResult = { courses: [], skipped: 0 };
  // Chặn HTML có hàng nghìn bảng lồng nhau: cheerio phải duyệt cây con của từng bảng, rất chậm
  if ((input.match(/<table/gi) ?? []).length > MAX_TABLES) return result;
  const rows = /<table/i.test(input) ? rowsFromHtml(input) : rowsFromText(input);
  const seenCodes = new Set<string>();
  let currentBlock = ""; // ô "//" nghĩa là cùng khối với hàng trên
  let currentElective = false;

  for (const cells of rows) {
    // chỉ nhận hàng dữ liệu: ô đầu là số thứ tự
    if (cells.length < 5 || !/^\d+$/.test((cells[0] ?? "").trim())) continue;

    const blockCell = collapseSpaces(cells[COL_BLOCK] ?? "");
    if (blockCell && blockCell !== "//") {
      currentBlock = cleanBlockName(blockCell);
      currentElective = /tự chọn|lựa chọn/i.test(blockCell);
    }
    const courseCode = collapseSpaces(cells[COL_CODE] ?? "");
    const courseName = collapseSpaces(cells[COL_NAME] ?? "");
    const credits = Number((cells[COL_CREDITS] ?? "").trim());
    const semesterText = (cells[COL_SEMESTER] ?? "").trim();
    const semester = /^\d{1,2}$/.test(semesterText) ? Number(semesterText) : null;

    if (
      !currentBlock ||
      !/^[A-Za-z0-9.]{2,20}$/.test(courseCode) ||
      !courseName ||
      !Number.isInteger(credits) ||
      credits < 0 ||
      credits > 20
    ) {
      result.skipped++;
      continue;
    }
    if (seenCodes.has(courseCode)) {
      result.skipped++;
      continue;
    }
    seenCodes.add(courseCode);
    result.courses.push({
      blockName: currentBlock,
      courseCode,
      courseName,
      credits,
      isElective: currentElective,
      semester,
    });
  }
  return result;
}

// So khớp tên môn với bảng điểm (bảng điểm chỉ lưu TÊN môn, không có mã):
// bỏ hoa/thường, khoảng trắng thừa, và ghi chú "(môn thay thế)"
export function normalizeCourseName(name: string): string {
  return collapseSpaces(name.replace(/\(môn thay thế\)/i, "")).toLowerCase();
}

export interface CurriculumSummary {
  requiredCredits: number; // tổng tín chỉ phải học
  completedCredits: number; // tín chỉ của các môn đã qua trong bảng điểm
  completedCourses: number;
  totalCourses: number;
}

// Tổng tín chỉ yêu cầu = môn bắt buộc + mỗi nhóm tự chọn tính một lần:
// lấy số "(nTC)" trong tên nhóm, nếu không ghi thì lấy môn ít tín chỉ nhất của nhóm.
export function buildCurriculumSummary(
  courses: { blockName: string; credits: number; isElective: boolean; completed: boolean }[],
): CurriculumSummary {
  let requiredCredits = 0;
  const electiveGroups = new Map<string, number[]>(); // tên nhóm -> danh sách tín chỉ
  for (const c of courses) {
    if (!c.isElective) requiredCredits += c.credits;
    else electiveGroups.set(c.blockName, [...(electiveGroups.get(c.blockName) ?? []), c.credits]);
  }
  for (const [blockName, credits] of electiveGroups) {
    const stated = blockName.match(/\((\d+)\s*TC\)/i);
    requiredCredits += stated ? Number(stated[1]) : Math.min(...credits);
  }
  const done = courses.filter((c) => c.completed);
  return {
    requiredCredits,
    completedCredits: done.reduce((sum, c) => sum + c.credits, 0),
    completedCourses: done.length,
    totalCourses: courses.length,
  };
}
