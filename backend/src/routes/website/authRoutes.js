import express from "express";
import { forgotPassword, login, logout, me, register, resetPassword, verifyResetCode } from "../../controllers/website/authController.js";
import { protectWebsite } from "../../middlewares/website/websiteAuth.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/verify-reset-code", verifyResetCode);
router.post("/reset-password", resetPassword);
router.get("/me", protectWebsite, me);
router.post("/logout", protectWebsite, logout);

export default router;
