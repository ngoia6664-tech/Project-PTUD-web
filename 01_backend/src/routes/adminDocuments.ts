import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import {
  getDocumentsAdminControllers,
  updateDocumentStatusController,
} from "../controllers/adminDocumentsControllers";
import { requireAdmin } from "../middleware/requireAdmin";
const router = Router();
router.get(
  "/documents",
  verifyToken,
  requireAdmin,
  getDocumentsAdminControllers,
);
router.patch(
  "/documents/:id/status",
  verifyToken,
  requireAdmin,
  updateDocumentStatusController,
);
export default router;
