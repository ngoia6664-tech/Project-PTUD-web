import { pool } from "../db/pool";
import { replaceClassSchedules, countManualOverlaps } from "../queries/classScheduleQueries";
import { replaceCurriculumCourses } from "../queries/curriculumQueries";
import { setSyncStatus } from "../queries/userQueries";
import { toCohort } from "../utils/cohorts";
import { parseCurriculum } from "./curriculumParser";
import { parseSchedule } from "./scheduleParser";
import type { QldtLoginResult } from "./qldtClient";

export type SyncResult = { ok: true } | { ok: false; reason: string };

// Đếm dữ liệu hiện có trong DB (kể cả phần giữ lại từ lần trước khi lần này không đọc được)
async function countUserData(userId: number) {
  const kq = await pool.query(
    `SELECT (SELECT count(*) FROM class_schedules WHERE user_id = $1)::int AS sessions,
            (SELECT count(*) FROM curriculum_courses WHERE user_id = $1)::int AS courses`,
    [userId],
  );
  return kq.rows[0] as { sessions: number; courses: number };
}

// Đồng bộ lịch học + chương trình đào tạo sau khi đăng nhập qldt đúng.
// Không bao giờ ném lỗi: lỗi chỉ ghi vào last_sync_status, dữ liệu cũ giữ nguyên.
// Phần nào đọc ra 0 dòng (trang lỗi/đổi giao diện) thì KHÔNG xóa dữ liệu cũ của phần đó.
export async function syncQldtData(userId: number, studentCode: string, result: QldtLoginResult) {
  let sync: SyncResult;
  try {
    sync = await runSync(userId, studentCode, result);
  } catch (error: any) {
    // chỉ log mã lỗi, không log message/stack (có thể chứa dữ liệu trang)
    console.error("[qldtSync] lỗi lưu dữ liệu", error?.code ?? error?.name);
    sync = { ok: false, reason: "db_error" };
    await setSyncStatus(pool, userId, "db_error", false).catch(() => {});
  }
  const counts = await countUserData(userId).catch(() => ({ sessions: 0, courses: 0 }));
  const manualConflicts = await countManualOverlaps(userId).catch(() => 0);
  return { sync, counts: { ...counts, manualConflicts } };
}

async function runSync(userId: number, studentCode: string, result: QldtLoginResult): Promise<SyncResult> {
  if (!result.pages) {
    const reason = result.pagesError ?? "qldt_unavailable";
    await setSyncStatus(pool, userId, reason, false);
    return { ok: false, reason };
  }

  const { sessions } = parseSchedule(result.pages.scheduleHtml);
  // curriculumHtml = null: lần này cố ý không tải chương trình (còn mới) → giữ dữ liệu cũ, không coi là lỗi
  const skippedCurriculum = result.pages.curriculumHtml === null;
  const { courses } = skippedCurriculum ? { courses: [] } : parseCurriculum(result.pages.curriculumHtml!);
  // CT090304 -> "CT9": chữ + số khóa (bỏ số 0 đầu)
  const cohort = toCohort(studentCode.slice(0, 2) + Number(studentCode.slice(2, 4)));

  const problems: string[] = [];
  if (sessions.length === 0) problems.push("schedule:layout_changed");
  if (!skippedCurriculum && courses.length === 0) problems.push("curriculum:layout_changed");
  else if (!skippedCurriculum && !cohort) problems.push("curriculum:cohort_unsupported");
  const saveSchedule = sessions.length > 0;
  const saveCurriculum = courses.length > 0 && cohort !== null;
  const status = problems.length === 0 ? "ok" : problems.join(",").slice(0, 100);

  if (!saveSchedule && !saveCurriculum) {
    await setSyncStatus(pool, userId, status, false);
    return { ok: false, reason: status };
  }

  // Lịch + chương trình + trạng thái cùng một transaction: lỗi giữa chừng thì cả ba quay về như cũ
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (saveSchedule) await replaceClassSchedules(userId, sessions, client);
    if (saveCurriculum) await replaceCurriculumCourses(userId, cohort, courses, client);
    await setSyncStatus(client, userId, status, true);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  return problems.length === 0 ? { ok: true } : { ok: false, reason: status };
}
