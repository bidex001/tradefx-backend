import express from "express";
import {protect} from '../middleware/authMiddleware.js'
import {adminOnly} from '../middleware/adminMiddleware.js'
import { createDeposit,getMyDeposit,getAllDeposits,approveDeposit,rejectDeposit,getDepositSettings } from "../controllers/depositController.js";

const depositRouter = express.Router()

depositRouter.get('/settings', protect, getDepositSettings)
depositRouter.post('/',protect,createDeposit)
depositRouter.get('/mine',protect,getMyDeposit)
depositRouter.get('/admin/all',protect,adminOnly,getAllDeposits)
depositRouter.patch('/:id/approve',protect,adminOnly,approveDeposit)
depositRouter.patch('/:id/reject',protect,adminOnly,rejectDeposit)

export default depositRouter
