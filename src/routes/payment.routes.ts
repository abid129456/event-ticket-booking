import { Router } from "express";
import { authorizeRoles, verifyAuth } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import {
    createPayment,
    getMyPayments,
    getPaymentById,
    updatePaymentStatus,
} from "../modules/payment.controller.js";
import { idParamSchema } from "../validations/common.validation.js";
import {
    createPaymentSchema,
    updatePaymentStatusSchema,
} from "../validations/extra.validation.js";

const router = Router();

router.post(
    "/",
    verifyAuth,
    validateRequest({ body: createPaymentSchema }),
    createPayment
);
router.get("/my-payments", verifyAuth, getMyPayments);
router.get(
    "/:id",
    verifyAuth,
    validateRequest({ params: idParamSchema }),
    getPaymentById
);
router.patch(
    "/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema, body: updatePaymentStatusSchema }),
    updatePaymentStatus
);

export default router;
