import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getMyTransactions } from "../controllers/transactionController.js";

const tranRouter = express.Router()

tranRouter.get(
    '/',protect,getMyTransactions
)

export default tranRouter