import { Router } from "express";
import { verifyOperator, verifyVerifiedOperator } from "../../middlewares/verifyOperator.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import {
  createBatchHandler,
  deleteBatchHandler,
  getBatch,
  getBatchOrdersHandler,
  getBatches,
  getMyBatches,
  updateBatchHandler,
  updateBatchStatusHandler,
} from "./batch.controller.js";

const router = Router();

router.get("/", getBatches);
router.get("/my", verifyToken, verifyOperator, getMyBatches);
router.get("/:id/orders", verifyToken, verifyOperator, getBatchOrdersHandler);
router.patch("/:id/status", verifyToken, verifyVerifiedOperator, updateBatchStatusHandler);
router.get("/:id", getBatch);
router.post("/", verifyToken, verifyVerifiedOperator, createBatchHandler);
router.patch("/:id", verifyToken, verifyVerifiedOperator, updateBatchHandler);
router.delete("/:id", verifyToken, verifyVerifiedOperator, deleteBatchHandler);

export default router;
