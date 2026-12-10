import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { getUsersControllers } from "../controllers/adminControllers";
import { requireAdmin } from "../middleware/requireAdmin";
const router = Router();
router.get("/users", verifyToken, requireAdmin, getUsersControllers);
export default router;
