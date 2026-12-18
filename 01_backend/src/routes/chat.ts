import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireAdmin } from "../middleware/requireAdmin";
import {
  chatController,
  chatStreamController,
  listConversationsController,
  getConversationController,
  deleteConversationController,
  deleteAllConversationsController,
  confirmActionController,
  cancelActionController,
} from "../controllers/chatControllers";

// Cả sinh viên và admin đều dùng; vai trò lấy từ DB trong controller
const router = Router();
router.post("/", verifyToken, chatController);
router.post("/stream", verifyToken, chatStreamController);
router.get("/conversations", verifyToken, listConversationsController);
router.get("/conversations/:id", verifyToken, getConversationController);
router.delete("/conversations/:id", verifyToken, deleteConversationController);
router.delete("/conversations", verifyToken, deleteAllConversationsController);
// Xác nhận đề xuất của admin: chỉ nhận id, không nhận tham số hành động từ client
router.post("/actions/:id/confirm", verifyToken, requireAdmin, confirmActionController);
router.post("/actions/:id/cancel", verifyToken, requireAdmin, cancelActionController);
export default router;
