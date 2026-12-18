import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireAdmin } from "../middleware/requireAdmin";
import {
  getScheduleClassesController,
  getScheduleByClassController,
  getCurriculumCoursesController,
  getGradeScaleController,
} from "../controllers/adminStudyControllers";
const router = Router();
router.get("/schedule/classes", verifyToken, requireAdmin, getScheduleClassesController);
router.get("/schedule", verifyToken, requireAdmin, getScheduleByClassController);
router.get("/curriculum/courses", verifyToken, requireAdmin, getCurriculumCoursesController);
router.get("/grade-scale", verifyToken, requireAdmin, getGradeScaleController);
export default router;
