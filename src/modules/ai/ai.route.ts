import { Router } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { verifyUser } from "../../middlewares/verifyUser.js";
import { harvestAssistant } from "./ai.controller.js";

const router = Router();

router.post("/harvest-assistant", verifyToken, verifyUser, harvestAssistant);

export default router;
