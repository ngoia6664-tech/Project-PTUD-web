import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import {
  getUsersControllers,
  updateStatusUserControllers,
} from "../controllers/adminControllers";
import { requireAdmin } from "../middleware/requireAdmin";
const router = Router();
router.get("/users", verifyToken, requireAdmin, getUsersControllers);
router.patch(
  "/users/:id/status",
  verifyToken,
  requireAdmin,
  updateStatusUserControllers,
);
export default router;
