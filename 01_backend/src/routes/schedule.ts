import { Router } from "express";
import {
  getSchedulesControllers,
  addSchedulesControllers,
  updateSchedulesControllers,
  deleteSchedulesControllers,
} from "../controllers/scheduleControllers";
import { validate } from "../middleware/validate.middleware";
import { ScheduleSchema } from "../schemas/schedule.schema";
import { xacThuc } from "../middleware/VerifyControllers";
const router = Router();
router.get("/", xacThuc, getSchedulesControllers);
router.post("/", xacThuc, validate(ScheduleSchema), addSchedulesControllers);
router.put(
  "/:id",
  xacThuc,
  validate(ScheduleSchema),
  updateSchedulesControllers,
);
router.delete("/:id", xacThuc, deleteSchedulesControllers);
export default router;
