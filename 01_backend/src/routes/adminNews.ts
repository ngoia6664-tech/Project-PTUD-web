import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireAdmin } from "../middleware/requireAdmin";
import {
  getAdminNewsController,
  setNewsVisibilityController,
  syncNewsController,
  getAdminNewsByIdController,
  updateNewsController,
  deleteNewsController,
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
router.get("/news/:id", verifyToken, requireAdmin, getAdminNewsByIdController);
router.put("/news/:id", verifyToken, requireAdmin, updateNewsController);
router.delete("/news/:id", verifyToken, requireAdmin, deleteNewsController);
export default router;
