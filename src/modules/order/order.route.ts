import { Router } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { verifyUser } from "../../middlewares/verifyUser.js";
import { createOrder, getMyOrders } from "./order.controller.js";

const router = Router();

router.post("/", verifyToken, verifyUser, createOrder);
router.get("/my", verifyToken, verifyUser, getMyOrders);

export default router;
