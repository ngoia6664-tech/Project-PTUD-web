import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import {
  importCurriculumController,
  getCurriculumController,
} from "../controllers/curriculumControllers";
const router = Router();
router.post("/import", verifyToken, importCurriculumController);
router.get("/", verifyToken, getCurriculumController);
export default router;
