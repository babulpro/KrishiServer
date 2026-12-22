import { Router } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { harvestAssistant } from "./ai.controller.js";

const router = Router();

// Any signed-in role (user, operator, admin) can use the assistant.
router.post("/harvest-assistant", verifyToken, harvestAssistant);

export default router;
