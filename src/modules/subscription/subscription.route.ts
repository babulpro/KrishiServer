import { Router } from "express";
import {
  verifyOperator,
  verifyVerifiedOperator,
} from "../../middlewares/verifyOperator.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import {
  createSubscriptionCheckoutHandler,
  getSubscriptionStatusHandler,
} from "./subscription.controller.js";

const router = Router();

router.get("/status", verifyToken, verifyOperator, getSubscriptionStatusHandler);
router.post(
  "/checkout",
  verifyToken,
  verifyVerifiedOperator,
  createSubscriptionCheckoutHandler
);

export default router;
