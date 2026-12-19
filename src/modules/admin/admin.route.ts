import { Router } from "express";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { getUsers, verifyOperator } from "./admin.controller.js";

const router = Router();

router.get("/users", verifyToken, verifyAdmin, getUsers);
router.patch("/users/:id/verify", verifyToken, verifyAdmin, verifyOperator);

export default router;
