import { NextFunction, Response } from "express";
import { Prisma } from "../generated/prisma/index.js";
import { prisma } from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
    cancelBookingWithInventory,
    confirmPendingBooking,
    createBookingWithInventory,
} from "../services/bookingInventory.service.js";
import { AppError } from "../utils/AppError.js";
import { getParamString } from "../utils/params.js";
import { sendResponse } from "../utils/response.js";

export const createBooking = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const { eventId, quantity, couponId, couponCode, status } = req.body;

        const booking = await createBookingWithInventory({
            userId: req.user.id,
            eventId,
            quantity,
            couponId,
            couponCode,
            status,
        });

        sendResponse(res, {
            statusCode: 201,
            message: "Booking created successfully",
            data: booking,
        });
    } catch (error) {
        next(error);
    }
};

export const getAllBookings = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const {
            eventId,
            status,
            page = 1,
            limit = 10,
        } = req.query as unknown as {
            eventId?: string;
            status?: "pending" | "confirmed" | "booking" | "cancelled";
            page?: number;
            limit?: number;
        };

        const where: Prisma.BookingWhereInput = {};

        if (req.user.role === "ORGANIZER") {
            where.event = { organizerId: req.user.id };
        } else {
            where.userId = req.user.id;
        }

        if (eventId) {
            where.eventId = eventId;
        }

        if (status) {
            where.status = status;
        }

        const skip = (page - 1) * limit;

        const [bookings, total] = await Promise.all([
            prisma.booking.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: limit,
                include: {
                    event: true,
                    coupon: true,
                    user: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            email: true,
                            phone: true,
                        },
                    },
                },
            }),
            prisma.booking.count({ where }),
        ]);

        sendResponse(res, {
            statusCode: 200,
            message: "Bookings fetched successfully",
            data: bookings,
            meta: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit) || 1,
            },
        });
    } catch (error) {
        next(error);
    }
};

export const getBookingById = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");

        const booking = await prisma.booking.findUnique({
            where: { id },
            include: {
                event: true,
                coupon: true,
                payments: true,
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        phone: true,
                    },
                },
            },
        });

        if (!booking) {
            throw new AppError(404, "Booking not found");
        }

        const isOwner = booking.userId === req.user.id;
        const isEventOrganizer =
            req.user.role === "ORGANIZER" && booking.event.organizerId === req.user.id;

        if (!isOwner && !isEventOrganizer) {
            throw new AppError(403, "Forbidden: You cannot access this booking");
        }

        sendResponse(res, {
            statusCode: 200,
            message: "Booking fetched successfully",
            data: booking,
        });
    } catch (error) {
        next(error);
    }
};

export const getMyTickets = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const bookings = await prisma.booking.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: "desc" },
            include: {
                event: true,
                coupon: true,
                payments: true,
            },
        });

        sendResponse(res, {
            statusCode: 200,
            message: "My tickets fetched successfully",
            data: bookings,
        });
    } catch (error) {
        next(error);
    }
};

export const confirmBooking = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");

        const confirmedBooking = await confirmPendingBooking({
            bookingId: id,
            actorId: req.user.id,
            actorRole: req.user.role,
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Booking confirmed successfully",
            data: confirmedBooking,
        });
    } catch (error) {
        next(error);
    }
};

export const cancelBooking = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");

        const cancelledBooking = await cancelBookingWithInventory({
            bookingId: id,
            actorId: req.user.id,
            actorRole: req.user.role,
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Booking cancelled successfully",
            data: cancelledBooking,
        });
    } catch (error) {
        next(error);
    }
};
