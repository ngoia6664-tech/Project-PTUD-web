import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { signGameTicket } from "../controllers/gameTicketControllers";
import { getMyGameStats } from "../controllers/gameStatsControllers";
const router = Router();
router.get("/ticket", verifyToken, signGameTicket);
router.get("/stats", verifyToken, getMyGameStats);
export default router;
