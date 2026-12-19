import { Router } from "express";
import { verifyOperator, verifyVerifiedOperator } from "../../middlewares/verifyOperator.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import {
  createBatchHandler,
  getBatch,
  getBatches,
  getMyBatches,
} from "./batch.controller.js";

const router = Router();

router.get("/", getBatches);
router.get("/my", verifyToken, verifyOperator, getMyBatches);
router.get("/:id", getBatch);
router.post("/", verifyToken, verifyVerifiedOperator, createBatchHandler);

export default router;
