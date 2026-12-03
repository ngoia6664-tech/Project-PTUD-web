import { Router } from "express";
import {
  getIdNewsControllers,
  getListNewsControllers,
  getNewsStateController,
  savedMarkedNewsControllers,
} from "../controllers/news.controllers";
import { xacThuc } from "../middleware/VerifyControllers";
const router = Router();
router.get("/layBaiviet", getIdNewsControllers); //Không cần xác thực vì ai cũng có thể xem được
router.get("/GetListNews", getListNewsControllers); //Không cần xác thực vì ai cũng có thể xem được
router.put("/savedMarkedNews", xacThuc, savedMarkedNewsControllers);
router.get("/getNewsState", xacThuc, getNewsStateController);
export default router;
