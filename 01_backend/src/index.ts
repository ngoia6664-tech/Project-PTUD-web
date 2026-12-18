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
import cors from "cors";
const app = express();
app.use(express.json());
// địa chỉ frontend được phép gọi API; khi deploy thì đặt FRONTEND_ORIGIN trong .env
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:3000" }));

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
app.use("/api/documents", documentsRouter);
app.use("/api/admin", adminUsersRouter);
app.use("/api/admin", adminDocumentsRouter);
app.use("/api/admin", adminNewsRouter);
const PORT = Number(process.env.PORT) || 4000;
app.listen(PORT, () => console.log(`Server chạy ở cổng ${PORT}`));
