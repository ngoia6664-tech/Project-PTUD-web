import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireAdmin } from "../middleware/requireAdmin";
import {
  getAdminClassNoticesController,
  createClassNoticeController,
  deleteClassNoticeController,
} from "../controllers/classNoticeControllers";
const router = Router();
router.get("/class-notices", verifyToken, requireAdmin, getAdminClassNoticesController);
router.post("/class-notices", verifyToken, requireAdmin, createClassNoticeController);
router.delete("/class-notices/:id", verifyToken, requireAdmin, deleteClassNoticeController);
export default router;
