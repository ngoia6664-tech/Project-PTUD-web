import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import {
  importScheduleController,
  getScheduleController,
  deleteScheduleController,
} from "../controllers/classScheduleControllers";
const router = Router();
router.post("/import", verifyToken, importScheduleController);
router.get("/", verifyToken, getScheduleController);
router.delete("/", verifyToken, deleteScheduleController);
export default router;
