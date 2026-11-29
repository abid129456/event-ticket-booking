import { Router } from "express";
import { verifyAuth } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import {
    cancelBooking,
    confirmBooking,
    createBooking,
    getAllBookings,
    getBookingById,
    getMyTickets,
} from "../modules/booking.controller.js";
import {
    createBookingSchema,
    listBookingsQuerySchema,
} from "../validations/booking.validation.js";
import { idParamSchema } from "../validations/common.validation.js";

const router = Router();

// Attendee tickets
router.get("/my-tickets", verifyAuth, getMyTickets);

// Legacy custom aliases
router.post(
    "/booking",
    verifyAuth,
    validateRequest({ body: createBookingSchema }),
    createBooking
);
router.get(
    "/allBooking",
    verifyAuth,
    validateRequest({ query: listBookingsQuerySchema }),
    getAllBookings
);
router.get(
    "/allBooking/:id",
    verifyAuth,
    validateRequest({ params: idParamSchema }),
    getBookingById
);

// Standard RESTful endpoints
router.post(
    "/",
    verifyAuth,
    validateRequest({ body: createBookingSchema }),
    createBooking
);
router.get(
    "/",
    verifyAuth,
    validateRequest({ query: listBookingsQuerySchema }),
    getAllBookings
);
router.get(
    "/:id",
    verifyAuth,
    validateRequest({ params: idParamSchema }),
    getBookingById
);
router.patch(
    "/:id/confirm",
    verifyAuth,
    validateRequest({ params: idParamSchema }),
    confirmBooking
);
router.patch(
    "/:id/cancel",
    verifyAuth,
    validateRequest({ params: idParamSchema }),
    cancelBooking
);

export default router;
