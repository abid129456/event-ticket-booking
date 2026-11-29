import { NextFunction, Response } from "express";
import { prisma } from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { confirmPendingBooking } from "../services/bookingInventory.service.js";
import { AppError } from "../utils/AppError.js";
import { getParamString } from "../utils/params.js";
import { sendResponse } from "../utils/response.js";

export const createPayment = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const { bookingId, couponId, price } = req.body;

        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { event: true },
        });

        if (!booking) {
            throw new AppError(404, "Booking not found");
        }

        if (booking.userId !== req.user.id) {
            throw new AppError(403, "Forbidden: You cannot pay for another user's booking");
        }

        if (booking.status === "cancelled") {
            throw new AppError(400, "Cannot create payment for a cancelled booking");
        }

        const existingPaid = await prisma.payment.findFirst({
            where: {
                bookingId,
                status: "paid",
            },
        });

        if (existingPaid) {
            throw new AppError(409, "Booking is already paid");
        }

        let finalPrice = booking.totalPrice;
        let resolvedCouponId = booking.couponId;

        if (couponId && couponId !== booking.couponId) {
            const coupon = await prisma.coupon.findFirst({
                where: {
                    id: couponId,
                    eventId: booking.eventId,
                },
            });

            if (!coupon) {
                throw new AppError(404, "Valid coupon not found for this event");
            }

            const basePrice = (booking.event.price ?? 0) * booking.quantity;
            finalPrice = Math.max(0, basePrice - coupon.discount);
            resolvedCouponId = coupon.id;
        }

        if (price !== undefined && price !== finalPrice) {
            throw new AppError(
                400,
                `Payment price (${price}) does not match expected totalPrice (${finalPrice})`
            );
        }

        const payment = await prisma.payment.create({
            data: {
                price: finalPrice,
                userId: req.user.id,
                eventId: booking.eventId,
                bookingId: booking.id,
                couponId: resolvedCouponId ?? null,
            },
        });

        sendResponse(res, {
            statusCode: 201,
            message: "Payment created successfully",
            data: payment,
        });
    } catch (error) {
        next(error);
    }
};

export const getMyPayments = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const payments = await prisma.payment.findMany({
            where: {
                userId: req.user.id,
            },
            orderBy: { createdAt: "desc" },
            include: {
                event: true,
                booking: true,
                coupon: true,
            },
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Payments fetched successfully",
            data: payments,
        });
    } catch (error) {
        next(error);
    }
};

export const getPaymentById = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");

        const payment = await prisma.payment.findUnique({
            where: { id },
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                    },
                },
                event: true,
                booking: true,
                coupon: true,
            },
        });

        if (!payment) {
            throw new AppError(404, "Payment not found");
        }

        const isOwner = payment.userId === req.user.id;
        const isEventOrganizer =
            req.user.role === "ORGANIZER" && payment.event.organizerId === req.user.id;

        if (!isOwner && !isEventOrganizer) {
            throw new AppError(403, "Forbidden: You cannot access this payment");
        }

        sendResponse(res, {
            statusCode: 200,
            message: "Payment fetched successfully",
            data: payment,
        });
    } catch (error) {
        next(error);
    }
};

export const updatePaymentStatus = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");
        const { status } = req.body as { status: "paid" | "rejected" };

        const payment = await prisma.payment.findUnique({
            where: { id },
            include: {
                event: true,
                booking: true,
            },
        });

        if (!payment) {
            throw new AppError(404, "Payment not found");
        }

        if (payment.event.organizerId !== req.user.id) {
            throw new AppError(403, "Forbidden: Only the event organizer can update payment status");
        }

        if (payment.status !== "pending") {
            throw new AppError(400, `Payment has already been marked as ${payment.status}`);
        }

        if (status === "paid" && payment.booking.status === "pending") {
            await confirmPendingBooking({
                bookingId: payment.bookingId,
                actorId: req.user.id,
                actorRole: req.user.role,
                skipActorCheck: true,
            });
        }

        const updatedPayment = await prisma.payment.update({
            where: { id },
            data: { status },
            include: {
                booking: true,
            },
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Payment status updated successfully",
            data: updatedPayment,
        });
    } catch (error) {
        next(error);
    }
};
