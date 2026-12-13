import "dotenv/config";
import express from "express";
import { pool } from "./db/pool";
import authRouter from "./routes/auth";
import gradesRouter from "./routes/grades";
import newsRouter from "./routes/news";
import scheduleRouter from "./routes/schedule";
import documentsRouter from "./routes/documents";
import adminRouter from "./routes/adminUsers";
import cors from "cors";
const app = express();
app.use(express.json());
app.use(cors({ origin: "http://localhost:3000" }));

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
app.use("/api/admin", adminRouter);
const PORT = Number(process.env.PORT) || 4000;
app.listen(PORT, () => console.log(`Server chạy ở cổng ${PORT}`));
