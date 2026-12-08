import { redirect } from "next/navigation";

/**
 * /admin/grading cũ: thang điểm nay là tab chỉ đọc trong Học vụ.
 * Giữ route để liên kết cũ vẫn vào được; component AdminGradingTable vẫn giữ nguyên file.
 */
export default function AdminGradingRedirect() {
  redirect("/admin/courses?tab=scale");
}
