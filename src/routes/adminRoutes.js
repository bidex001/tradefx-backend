import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { adminOnly } from "../middleware/adminMiddleware.js";
import { getAllusers ,getUserById,updateUserWallet,updateUserStatus,deleteUser} from "../controllers/admincontroller.js";
import { getUserTransactions } from "../controllers/transactionController.js";
import { getDashboardStats } from "../controllers/dashBoardController.js";
import { getRecentActivity } from "../controllers/dashboardActivityController.js";
import { expirePackages } from "../controllers/packageController.js";



const adminRouter = express.Router()

adminRouter.get("/dashboard",protect,adminOnly,(req,res)=>{
    res.json({
        message:'welcome to admin dashboard',
        admin:req.user
    })
})

adminRouter.get("/users",protect,adminOnly,getAllusers)
adminRouter.get('/users/:id',protect,adminOnly,getUserById)
adminRouter.patch('/users/:id/wallet',protect,adminOnly,updateUserWallet)
adminRouter.patch('/users/:id/status',protect,adminOnly,updateUserStatus)
adminRouter.delete('/users/:id',protect,adminOnly,deleteUser)
adminRouter.get('/users/:id/transactions',protect,adminOnly,getUserTransactions)
adminRouter.get('/dashboard/stats',protect,adminOnly,getDashboardStats)
adminRouter.get('/dashboard/activity',protect,adminOnly,getRecentActivity)
adminRouter.post('/packages/expire',protect,adminOnly,expirePackages)


export default adminRouter
