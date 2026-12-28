import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireAdmin } from "../middleware/requireAdmin";
import {
  getCurriculumCoursesController,
  getGradeScaleController,
} from "../controllers/adminStudyControllers";
const router = Router();
router.get("/curriculum/courses", verifyToken, requireAdmin, getCurriculumCoursesController);
router.get("/grade-scale", verifyToken, requireAdmin, getGradeScaleController);
export default router;
