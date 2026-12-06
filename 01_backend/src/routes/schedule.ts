import { Router } from "express";
import {
  getSchedulesControllers,
  addSchedulesControllers,
  updateSchedulesControllers,
  deleteSchedulesControllers,
} from "../controllers/scheduleControllers";
const router = Router();
router.get("/getSchedules", getSchedulesControllers);
router.post("/addSchedules", addSchedulesControllers);
router.put("/updateSchedules", updateSchedulesControllers);
router.put("/deleteSchedules", deleteSchedulesControllers);
export default router;
