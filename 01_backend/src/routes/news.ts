import { Router } from "express";
import { getNewsControllers } from "../controllers/news.controllers";
const router = Router();
router.get("/layBaiviet", getNewsControllers); //Không cần xác thực vì ai cũng có thể xem được
export default router;
