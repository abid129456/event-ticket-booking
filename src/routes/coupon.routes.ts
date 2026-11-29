import { Router } from "express";
import { authorizeRoles, verifyAuth } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import {
    createCoupon,
    deleteCoupon,
    getCouponById,
    getCoupons,
    updateCoupon,
} from "../modules/coupon.controller.js";
import { idParamSchema } from "../validations/common.validation.js";
import { createCouponSchema, updateCouponSchema } from "../validations/extra.validation.js";

const router = Router();

// Legacy custom aliases
router.post(
    "/coupon",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ body: createCouponSchema }),
    createCoupon
);
router.get("/allcoupon", getCoupons);
router.get("/allcoupon/:id", validateRequest({ params: idParamSchema }), getCouponById);
router.patch(
    "/allcoupon/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema, body: updateCouponSchema }),
    updateCoupon
);
router.delete(
    "/allcoupon/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema }),
    deleteCoupon
);

// Standard RESTful endpoints
router.post(
    "/",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ body: createCouponSchema }),
    createCoupon
);
router.get("/", getCoupons);
router.get("/:id", validateRequest({ params: idParamSchema }), getCouponById);
router.patch(
    "/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema, body: updateCouponSchema }),
    updateCoupon
);
router.delete(
    "/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema }),
    deleteCoupon
);

export default router;
