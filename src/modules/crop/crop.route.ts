import { Router } from "express";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import {
  createCropHandler,
  deleteCropHandler,
  getCrops,
  updateCropHandler,
} from "./crop.controller.js";

const router = Router();

router.get("/", getCrops);
router.post("/", verifyToken, verifyAdmin, createCropHandler);
router.patch("/:id", verifyToken, verifyAdmin, updateCropHandler);
router.delete("/:id", verifyToken, verifyAdmin, deleteCropHandler);

export default router;
