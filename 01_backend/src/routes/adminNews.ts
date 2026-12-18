import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireAdmin } from "../middleware/requireAdmin";
import {
  getAdminNewsController,
  setNewsVisibilityController,
  syncNewsController,
} from "../controllers/adminNewsControllers";
const router = Router();
router.post("/news/sync", verifyToken, requireAdmin, syncNewsController);
router.get("/news", verifyToken, requireAdmin, getAdminNewsController);
router.patch(
  "/news/:id/visibility",
  verifyToken,
  requireAdmin,
  setNewsVisibilityController,
);
export default router;
