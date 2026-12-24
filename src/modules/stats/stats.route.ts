import { Router } from "express";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";
import { verifyOperator } from "../../middlewares/verifyOperator.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import {
  getAdminStatsHandler,
  getOperatorOrdersHandler,
  getOperatorStatsHandler,
} from "./stats.controller.js";

export const operatorStatsRoutes = Router();

operatorStatsRoutes.get(
  "/stats",
  verifyToken,
  verifyOperator,
  getOperatorStatsHandler,
);

operatorStatsRoutes.get(
  "/orders",
  verifyToken,
  verifyOperator,
  getOperatorOrdersHandler,
);

export const adminStatsRoutes = Router();

adminStatsRoutes.get(
  "/stats",
  verifyToken,
  verifyAdmin,
  getAdminStatsHandler,
);
