import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
    createWithdrawal,
    getMyWithdrawal,
    getMyWithdrawals
} from "../controllers/withdrawalController.js";

const withdrawalRouter = express.Router();

withdrawalRouter.post("/", protect, createWithdrawal);
withdrawalRouter.get("/mine", protect, getMyWithdrawals);
withdrawalRouter.get("/:id", protect, getMyWithdrawal);

export default withdrawalRouter;
