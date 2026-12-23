import { Router } from "express";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { getAdminBatches } from "../batch/batch.controller.js";
import { getAdminPayments } from "../payment/payment.controller.js";
import {
  deleteUserHandler,
  getUsers,
  updateUserRoleHandler,
  verifyOperator,
} from "./admin.controller.js";

const router = Router();

router.get("/users", verifyToken, verifyAdmin, getUsers);
router.patch("/users/:id/verify", verifyToken, verifyAdmin, verifyOperator);
router.patch("/users/:id/role", verifyToken, verifyAdmin, updateUserRoleHandler);
router.delete("/users/:id", verifyToken, verifyAdmin, deleteUserHandler);
router.get("/batches", verifyToken, verifyAdmin, getAdminBatches);
router.get("/payments", verifyToken, verifyAdmin, getAdminPayments);

export default router;
