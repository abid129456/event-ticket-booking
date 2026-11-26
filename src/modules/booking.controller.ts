import { AuthRequest } from "../middleware/auth.middleware.js";
import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";


export const createBooking = async (req: Request, res: Response) => {
    try {
        const { userId, eventId, status } = req.body;

        const booking = await prisma.booking.create({
            data: {
                userId,
                eventId,
                status
            }
        });

        return res.status(201).json({
            success: true,
            message: "Booking created successfully",
            data: booking
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};




// Get All Bookings
export const getAllBookings = async (req: Request, res: Response) => {
    try {
        const bookings = await prisma.booking.findMany();

        return res.status(200).json({
            success: true,
            messsage: "Booking fetched successfully",
            data: bookings
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};


//single booking id er data ber dekar jonno 

export const getBookingById = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const booking = await prisma.booking.findUnique({
            where: { id },
            // include: {
            //     user: true,
            //     event: true
            // }
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking fetched successfully",
            data: booking
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};


export const getMyTickets = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;

        const bookings = await prisma.booking.findMany({
            where: { userId },
            include: {
                event: true
            }
        });

        res.status(200).json({
            success: true,
            message: "My tickets fetched successfully",
            data: bookings
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch my tickets",
            error
        });
    }
};


// cancelBooking

export const cancelBooking = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const userId = req.user?.id;

        const booking = await prisma.booking.findUnique({
            where: { id }
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        // console.log("Booking User ID:", booking.userId);
        // console.log("Login User ID:", userId);

        if (booking.userId !== userId) {
            return res.status(403).json({
                success: false,
                message: "You cannot cancel another user's booking"
            });
        }

        if (booking.status !== "pending") {
            return res.status(400).json({
                success: false,
                message: "Only pending bookings can be cancelled"
            });
        }

        const cancelledBooking = await prisma.booking.update({
            where: { id },
            data: { status: "cancelled" }
        });

        res.status(200).json({
            success: true,
            message: "Booking cancelled successfully",
            data: cancelledBooking
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to cancel booking",
            error
        });
    }
};