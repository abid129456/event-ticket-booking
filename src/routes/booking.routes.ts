import { Router } from "express";
import { cancelBooking, createBooking, getAllBookings, getBookingById, getMyTickets } from "../modules/booking.controller.js";
import { verifyAuth } from "../middleware/auth.middleware.js";




const router = Router();

router.post("/booking",createBooking)
router.get("/allBooking", getAllBookings )
router.get("/allBooking/:id", getBookingById)
// router.get("/allBooking/:id", )

router.get("/my-tickets", verifyAuth, getMyTickets)

// router.patch("/Booking/:id/cancel", verifyAuth, cancelBooking)
router.patch("/:id/cancel", verifyAuth, cancelBooking);


export default router;