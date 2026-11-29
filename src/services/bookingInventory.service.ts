import { prisma } from "../config/prisma.js";
import { UserRole } from "../generated/prisma/index.js";
import { AppError } from "../utils/AppError.js";
import { DbClient, runWithTransactionFallback } from "../utils/dbTransaction.js";
import { emailService } from "./email.service.js";

const assertEventBookable = (event: {
    id: string;
    status: string;
    startTime: Date | null;
    endTime: Date | null;
    availableSeats: number;
}, quantity: number) => {
    if (event.status !== "active") {
        throw new AppError(400, "Event is not active for booking");
    }

    const now = new Date();
    if (event.endTime && event.endTime < now) {
        throw new AppError(400, "Event has already ended");
    }
    if (!event.endTime && event.startTime && event.startTime < now) {
        throw new AppError(400, "Event has already started");
    }

    if (event.availableSeats < quantity) {
        throw new AppError(
            409,
            `Not enough seats available. Requested: ${quantity}, Available: ${event.availableSeats}`
        );
    }
};

const decrementSeatsAtomically = async (
    client: DbClient,
    eventId: string,
    quantity: number
): Promise<void> => {
    const result = await client.event.updateMany({
        where: {
            id: eventId,
            status: "active",
            availableSeats: { gte: quantity },
        },
        data: {
            availableSeats: { decrement: quantity },
            seat: { decrement: quantity },
        },
    });

    if (result.count === 0) {
        throw new AppError(409, "Not enough seats available for this event");
    }
};

const restoreSeats = async (
    client: DbClient,
    eventId: string,
    quantity: number
): Promise<void> => {
    await client.event.update({
        where: { id: eventId },
        data: {
            availableSeats: { increment: quantity },
            seat: { increment: quantity },
        },
    });
};

export const createBookingWithInventory = async (params: {
    userId: string;
    eventId: string;
    quantity: number;
    couponId?: string;
    couponCode?: string;
    status: "pending" | "confirmed";
}) => {
    const [user, event] = await Promise.all([
        prisma.user.findUnique({
            where: { id: params.userId },
            select: { id: true, email: true, firstName: true },
        }),
        prisma.event.findUnique({
            where: { id: params.eventId },
        }),
    ]);

    if (!user) {
        throw new AppError(404, "User not found");
    }

    if (!event) {
        throw new AppError(404, "Event not found");
    }

    assertEventBookable(event, params.quantity);

    let resolvedCouponId: string | null = null;
    let discountAmount = 0;

    if (params.couponId || params.couponCode) {
        const coupon = await prisma.coupon.findFirst({
            where: {
                eventId: event.id,
                ...(params.couponId ? { id: params.couponId } : {}),
                ...(params.couponCode ? { code: params.couponCode.toUpperCase() } : {}),
            },
        });

        if (!coupon) {
            throw new AppError(404, "Coupon not found for this event");
        }

        resolvedCouponId = coupon.id;
        discountAmount = coupon.discount;
    }

    const basePrice = (event.price ?? 0) * params.quantity;
    const totalPrice = Math.max(0, basePrice - discountAmount);

    if (totalPrice < 0 || !Number.isFinite(totalPrice)) {
        throw new AppError(400, "Invalid calculated booking totalPrice");
    }

    const booking = await runWithTransactionFallback(async (client, usedTransaction) => {
        if (params.status === "confirmed") {
            await decrementSeatsAtomically(client, event.id, params.quantity);
        }

        try {
            return await client.booking.create({
                data: {
                    userId: params.userId,
                    eventId: event.id,
                    quantity: params.quantity,
                    totalPrice,
                    couponId: resolvedCouponId,
                    status: params.status,
                },
                include: {
                    event: true,
                    coupon: true,
                },
            });
        } catch (error) {
            if (params.status === "confirmed" && !usedTransaction) {
                await restoreSeats(prisma, event.id, params.quantity).catch((rollbackErr) => {
                    console.error("Seat rollback failed:", rollbackErr);
                });
            }
            throw error;
        }
    });

    if (booking.status === "confirmed") {
        void emailService.sendBookingConfirmationEmail({
            to: user.email,
            firstName: user.firstName,
            eventName: event.name,
            bookingId: booking.id,
            quantity: booking.quantity,
            totalPrice: booking.totalPrice,
            startTime: event.startTime,
            location: event.location,
        });
    }

    return booking;
};

export const confirmPendingBooking = async (params: {
    bookingId: string;
    actorId: string;
    actorRole: UserRole;
    skipActorCheck?: boolean;
}) => {
    const existing = await prisma.booking.findUnique({
        where: { id: params.bookingId },
        include: {
            event: true,
            user: {
                select: { id: true, email: true, firstName: true },
            },
        },
    });

    if (!existing) {
        throw new AppError(404, "Booking not found");
    }

    if (!params.skipActorCheck) {
        const isOwner = existing.userId === params.actorId;
        const isEventOrganizer =
            params.actorRole === "ORGANIZER" && existing.event.organizerId === params.actorId;

        if (!isOwner && !isEventOrganizer) {
            throw new AppError(403, "Forbidden: You cannot confirm this booking");
        }
    }

    if (existing.status === "cancelled") {
        throw new AppError(400, "Cancelled booking cannot be confirmed");
    }

    if (existing.status === "confirmed" || existing.status === "booking") {
        throw new AppError(400, "Booking is already confirmed");
    }

    assertEventBookable(existing.event, existing.quantity);

    const confirmed = await runWithTransactionFallback(async (client, usedTransaction) => {
        await decrementSeatsAtomically(client, existing.eventId, existing.quantity);

        const updated = await client.booking.updateMany({
            where: {
                id: existing.id,
                status: "pending",
            },
            data: {
                status: "confirmed",
            },
        });

        if (updated.count === 0) {
            if (!usedTransaction) {
                await restoreSeats(prisma, existing.eventId, existing.quantity).catch((err) => {
                    console.error("Seat rollback failed:", err);
                });
            }
            throw new AppError(409, "Booking status changed concurrently");
        }

        return client.booking.findUnique({
            where: { id: existing.id },
            include: {
                event: true,
                coupon: true,
            },
        });
    });

    if (confirmed) {
        void emailService.sendBookingConfirmationEmail({
            to: existing.user.email,
            firstName: existing.user.firstName,
            eventName: existing.event.name,
            bookingId: confirmed.id,
            quantity: confirmed.quantity,
            totalPrice: confirmed.totalPrice,
            startTime: existing.event.startTime,
            location: existing.event.location,
        });
    }

    return confirmed;
};

export const cancelBookingWithInventory = async (params: {
    bookingId: string;
    actorId: string;
    actorRole: UserRole;
}) => {
    const existing = await prisma.booking.findUnique({
        where: { id: params.bookingId },
        include: {
            event: true,
            user: {
                select: { id: true, email: true, firstName: true },
            },
        },
    });

    if (!existing) {
        throw new AppError(404, "Booking not found");
    }

    const isOwner = existing.userId === params.actorId;
    const isEventOrganizer =
        params.actorRole === "ORGANIZER" && existing.event.organizerId === params.actorId;

    if (!isOwner && !isEventOrganizer) {
        throw new AppError(403, "Forbidden: You cannot cancel another user's booking");
    }

    if (existing.status === "cancelled") {
        throw new AppError(400, "Booking is already cancelled");
    }

    const wasSeated = existing.status === "confirmed" || existing.status === "booking";

    const cancelled = await runWithTransactionFallback(async (client) => {
        const updated = await client.booking.updateMany({
            where: {
                id: existing.id,
                status: { in: ["pending", "confirmed", "booking"] },
            },
            data: {
                status: "cancelled",
            },
        });

        if (updated.count === 0) {
            throw new AppError(409, "Booking has already been cancelled");
        }

        if (wasSeated) {
            await restoreSeats(client, existing.eventId, existing.quantity);
        }

        return client.booking.findUnique({
            where: { id: existing.id },
            include: {
                event: true,
                coupon: true,
            },
        });
    });

    void emailService.sendBookingCancellationEmail({
        to: existing.user.email,
        firstName: existing.user.firstName,
        eventName: existing.event.name,
        bookingId: existing.id,
        quantity: wasSeated ? existing.quantity : 0,
    });

    return cancelled;
};
