import { Router } from "express";
import { createCoupon, deleteCoupon, getCouponById, getCoupons, updateCoupon } from "../modules/coupon.controller.js";
import { verifyAuth } from "../middleware/auth.middleware.js";






const router = Router();


router.post("/coupon", verifyAuth, createCoupon);
router.get("/allcoupon",  getCoupons);
router.get("/allcoupon/:id",  getCouponById);
router.patch("/allcoupon/:id", verifyAuth,  updateCoupon);
router.delete("/allcoupon/:id", verifyAuth,  deleteCoupon);

export default router;