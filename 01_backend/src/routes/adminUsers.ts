import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import {
  deleteUsersRegisterControllers,
  getUsersController,
  updateUserStatusController,
} from "../controllers/adminUsersControllers";
import { requireAdmin } from "../middleware/requireAdmin";
const router = Router();
router.get("/users", verifyToken, requireAdmin, getUsersController);
router.patch(
  "/users/:id/status",
  verifyToken,
  requireAdmin,
  updateUserStatusController,
);
router.delete(
  "/users/:id",
  verifyToken,
  requireAdmin,
  deleteUsersRegisterControllers,
);
export default router;
