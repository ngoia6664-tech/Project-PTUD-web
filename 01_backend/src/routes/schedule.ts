import { Router } from "express";
import {
  getSchedulesController,
  createScheduleController,
  updateScheduleController,
  deleteScheduleController,
} from "../controllers/scheduleControllers";
import { validate } from "../middleware/validate";
import { ScheduleSchema } from "../schemas/schedule.schema";
import { verifyToken } from "../middleware/verifyToken";
const router = Router();
router.get("/", verifyToken, getSchedulesController);
router.post(
  "/",
  verifyToken,
  validate(ScheduleSchema),
  createScheduleController,
);
router.put(
  "/:id",
  verifyToken,
  validate(ScheduleSchema),
  updateScheduleController,
);
router.delete("/:id", verifyToken, deleteScheduleController);
export default router;
