import { Router } from "express";
import {
  getSchedulesControllers,
  addSchedulesControllers,
  updateSchedulesControllers,
  deleteSchedulesControllers,
} from "../controllers/scheduleControllers";
import { validate } from "../middleware/validate";
import { ScheduleSchema } from "../schemas/schedule.schema";
import { verifyToken } from "../middleware/verifyToken";
const router = Router();
router.get("/", verifyToken, getSchedulesControllers);
router.post(
  "/",
  verifyToken,
  validate(ScheduleSchema),
  addSchedulesControllers,
);
router.put(
  "/:id",
  verifyToken,
  validate(ScheduleSchema),
  updateSchedulesControllers,
);
router.delete("/:id", verifyToken, deleteSchedulesControllers);
export default router;
