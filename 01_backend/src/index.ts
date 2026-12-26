import "dotenv/config";
import express from "express";
import { pool } from "./db/pool";
import authRouter from "./routes/auth";
import gradesRouter from "./routes/grades";
import newsRouter from "./routes/news";
import scheduleRouter from "./routes/schedule";
import documentsRouter from "./routes/documents";
import adminUsersRouter from "./routes/adminUsers";
import adminDocumentsRouter from "./routes/adminDocuments";
import adminNewsRouter from "./routes/adminNews";
import classScheduleRouter from "./routes/classSchedule";
import curriculumRouter from "./routes/curriculum";
import adminStudyRouter from "./routes/adminStudy";
import chatRouter from "./routes/chat";
import gameTicketRouter from "./routes/gameTicket";
import cors from "cors";
const app = express();
// Chỉ 2 route nhập (sinh viên dán trang qldt tới 500 KB) được nhận body lớn;
// các route khác giữ mặc định 100 KB. Body đã đọc ở dòng đầu thì express.json() sau bỏ qua.
app.use(
  ["/api/schedule/import", "/api/curriculum/import"],
  express.json({ limit: "600kb" }),
);
app.use(express.json());
// địa chỉ frontend được phép gọi API; khi deploy thì đặt FRONTEND_ORIGIN trong .env

// FRONTEND_ORIGIN có thể chứa nhiều origin, ngăn cách bằng dấu phẩy
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim());

app.use(cors({ origin: allowedOrigins }));

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false });
  }
});
app.use("/api/auth", authRouter);
app.use("/api/grades", gradesRouter);
app.use("/api/news", newsRouter);
app.use("/api/schedules", scheduleRouter);
app.use("/api/schedule", classScheduleRouter);
app.use("/api/curriculum", curriculumRouter);
app.use("/api/documents", documentsRouter);
app.use("/api/admin", adminUsersRouter);
app.use("/api/admin", adminDocumentsRouter);
app.use("/api/admin", adminNewsRouter);
app.use("/api/admin", adminStudyRouter);
app.use("/api/chat", chatRouter);
app.use("/api/game", gameTicketRouter);
const PORT = Number(process.env.PORT) || 4000;
app.listen(PORT, () => console.log(`Server chạy ở cổng ${PORT}`));
