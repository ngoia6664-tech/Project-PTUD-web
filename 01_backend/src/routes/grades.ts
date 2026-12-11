import { Router } from "express";
import {
  calculateGpaController,
  parseTranscriptController,
  saveGradeSnapshotController,
  getGradeSnapshotController,
  getGradeSummaryController,
} from "../controllers/gradesControllers";
import { verifyToken } from "../middleware/verifyToken";
const router = Router();
router.post("/parse", verifyToken, parseTranscriptController);
router.post("/gpa", verifyToken, calculateGpaController);
router.put("/saveGradeSnapshot", verifyToken, saveGradeSnapshotController);
router.get("/getSnapShot", verifyToken, getGradeSnapshotController);
router.get("/summary", verifyToken, getGradeSummaryController);
export default router;
