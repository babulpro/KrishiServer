import { Router } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "../../config/betterAuth.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { getAuthToken, getMeTest } from "./auth.controller.js";

const router = Router();

// Specific app routes must come before the BetterAuth wildcard handler.
router.get("/api/auth/me-test", verifyToken, getMeTest);
router.get("/api/auth-token", getAuthToken);

// BetterAuth routes: sign-up, sign-in, OAuth callback, get-session, sign-out, etc.
router.all("/api/auth/*splat", toNodeHandler(auth));

export default router;
