import { Router } from "express";
import {
  getIdNewsControllers,
  getListNewsControllers,
} from "../controllers/news.controllers";
const router = Router();
router.get("/layBaiviet", getIdNewsControllers); //Không cần xác thực vì ai cũng có thể xem được
router.get("/GetListNews", getListNewsControllers); //Không cần xác thực vì ai cũng có thể xem được
export default router;
