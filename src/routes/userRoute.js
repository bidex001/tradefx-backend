import express from 'express'
import { protect } from '../middleware/authMiddleware.js'
import { getMyReferrals, getReferralSummary } from '../controllers/referralController.js'
import { getPackages, activatePackage } from '../controllers/packageController.js'
import { getMyPackages } from '../controllers/myPackageController.js'
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../controllers/notificationController.js'
import { getMyProfile } from '../controllers/profileController.js'



const userRouter = express.Router()

userRouter.get("/profile", protect, getMyProfile)

userRouter.get('/referrals', protect, getMyReferrals)
userRouter.get('/referral-summary', protect, getReferralSummary)
userRouter.get('/packages', protect, getPackages)
userRouter.post("/packages/activate", protect, activatePackage);
userRouter.get('/my-packages', protect, getMyPackages)
userRouter.get("/notifications", protect, getNotifications);

userRouter.patch(
    "/notifications/read-all",
    protect,
    markAllNotificationsRead
);

userRouter.patch(
    "/notifications/:id/read",
    protect,
    markNotificationRead
);

export default userRouter
