import { Router } from "express";
import {
  getNewsByIdController,
  getNewsListController,
  getNewsStateController,
  saveNewsStateController,
} from "../controllers/newsControllers";
import { verifyToken } from "../middleware/verifyToken";
const router = Router();
router.get("/layBaiviet", getNewsByIdController); //Không cần xác thực vì ai cũng có thể xem được
router.get("/GetListNews", getNewsListController); //Không cần xác thực vì ai cũng có thể xem được
router.put("/saveNewsState", verifyToken, saveNewsStateController);
router.get("/getNewsState", verifyToken, getNewsStateController);
export default router;
