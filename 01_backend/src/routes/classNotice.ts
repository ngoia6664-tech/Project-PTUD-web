import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { getMyClassNoticesController } from "../controllers/classNoticeControllers";
const router = Router();
router.get("/", verifyToken, getMyClassNoticesController);
export default router;
