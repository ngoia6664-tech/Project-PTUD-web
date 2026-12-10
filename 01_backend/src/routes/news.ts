import { Router } from "express";
import {
  getIdNewsControllers,
  getListNewsControllers,
  getNewsStateController,
  savedMarkedNewsControllers,
} from "../controllers/newsControllers";
import { verifyToken } from "../middleware/verifyToken";
const router = Router();
router.get("/layBaiviet", getIdNewsControllers); //Không cần xác thực vì ai cũng có thể xem được
router.get("/GetListNews", getListNewsControllers); //Không cần xác thực vì ai cũng có thể xem được
router.put("/savedMarkedNews", verifyToken, savedMarkedNewsControllers);
router.get("/getNewsState", verifyToken, getNewsStateController);
export default router;
