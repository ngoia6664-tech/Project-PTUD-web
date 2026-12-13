import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import {
  deleteDocumentControllers,
  getDocumentsControllers,
  getMyDocumentsControllers,
  getDocumentsSavedControllers,
  postDocumentControllers,
  saveDocumentsControllers,
  updateDocumentControllers,
} from "../controllers/documentsControllers";
const router = Router();
router.get("/", verifyToken, getDocumentsControllers);
router.post("/", verifyToken, postDocumentControllers);
router.put("/:id", verifyToken, updateDocumentControllers);
router.delete("/:id", verifyToken, deleteDocumentControllers);
router.post("/:id", verifyToken, saveDocumentsControllers);
router.get("/saved", verifyToken, getDocumentsSavedControllers);
router.get("/mine", verifyToken, getMyDocumentsControllers);
export default router;
