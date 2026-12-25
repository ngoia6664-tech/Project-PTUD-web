import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { signGameTicket } from "../controllers/gameTicketControllers";
const router = Router();
router.post("/ticket", verifyToken, signGameTicket);
export default router;
