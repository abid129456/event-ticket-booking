import { Router } from "express";

import {
    createPayment,
    getMyPayments,
    getPaymentById,
    updatePaymentStatus
} from "../modules/payment.controller.js";
import { verifyAuth } from "../middleware/auth.middleware.js";



const router = Router();

// Create Payment
router.post("/", verifyAuth, createPayment);

// Get My Payments
router.get("/my-payments",verifyAuth, getMyPayments);

// Get Payment By ID
router.get("/:id",verifyAuth,  getPaymentById);

// Update Payment Status
router.patch("/:id", verifyAuth, updatePaymentStatus);

export default router;