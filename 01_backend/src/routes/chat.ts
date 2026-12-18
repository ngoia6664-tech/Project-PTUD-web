import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import {
  chatController,
  chatStreamController,
  listConversationsController,
  getConversationController,
  deleteConversationController,
  deleteAllConversationsController,
} from "../controllers/chatControllers";

// Cả sinh viên và admin đều dùng; vai trò lấy từ DB trong controller
const router = Router();
router.post("/", verifyToken, chatController);
router.post("/stream", verifyToken, chatStreamController);
router.get("/conversations", verifyToken, listConversationsController);
router.get("/conversations/:id", verifyToken, getConversationController);
router.delete("/conversations/:id", verifyToken, deleteConversationController);
router.delete("/conversations", verifyToken, deleteAllConversationsController);
export default router;
