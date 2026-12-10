import { Router } from "express";
import {
  TinhGPA,
  PhanTichBangDiem,
  saveSnapShotControllers,
  getSnapShotControllers,
  getSummary,
} from "../controllers/gradeControllers";
import { verifyToken } from "../middleware/verifyToken";
const router = Router();
router.post("/parse", verifyToken, PhanTichBangDiem);
router.post("/gpa", verifyToken, TinhGPA);
router.put("/saveSnapShot", verifyToken, saveSnapShotControllers);
router.get("/getSnapShot", verifyToken, getSnapShotControllers);
router.get("/summary", verifyToken, getSummary);
export default router;
