import express from "express";
import rateLimit from "express-rate-limit";
import { signup, login, requestPasswordReset, resetPassword, verifyEmail, resendVerification } from "../controllers/authController.js";

const authRoutes = express.Router()

const signupLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Too many signup attempts. Please try again later." }
});

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { message: "Too many login attempts. Please try again later." }
});

const recoveryLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false, message: { message: "Too many requests. Please try again later." } });

authRoutes.post("/signup", signupLimiter, signup)
authRoutes.post("/login", loginLimiter, login)
authRoutes.post("/forgot-password", recoveryLimiter, requestPasswordReset)
authRoutes.post("/reset-password", recoveryLimiter, resetPassword)
authRoutes.get("/verify-email", verifyEmail)
authRoutes.post("/resend-verification", recoveryLimiter, resendVerification)

export default authRoutes
