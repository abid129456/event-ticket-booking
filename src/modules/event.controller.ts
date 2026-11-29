import { NextFunction, Response } from "express";
import { Prisma } from "../generated/prisma/index.js";
import { prisma } from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { AppError } from "../utils/AppError.js";
import { assertEventOwnership } from "../utils/ownership.js";
import { getParamString } from "../utils/params.js";
import { sendResponse } from "../utils/response.js";

const eventInclude = {
    organizer: {
        select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            designation: true,
        },
    },
    guests: true,
} as const;

export const createEvent = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const {
            name,
            shortDescription,
            startTime,
            endTime,
            description,
            status,
            location,
            price,
            totalSeats,
            seat,
            banner,
        } = req.body;

        const resolvedTotalSeats = totalSeats ?? seat ?? 0;

        const event = await prisma.event.create({
            data: {
                name,
                shortDescription,
                startTime: startTime ?? null,
                endTime: endTime ?? null,
                description: description ?? null,
                status,
                location: location ?? null,
                price: price ?? null,
                totalSeats: resolvedTotalSeats,
                availableSeats: resolvedTotalSeats,
                seat: resolvedTotalSeats,
                banner: banner ?? null,
                organizerId: req.user.id,
            },
            include: eventInclude,
        });

        sendResponse(res, {
            statusCode: 201,
            message: "Event created successfully",
            data: event,
        });
    } catch (error) {
        next(error);
    }
};

export const getAllEvents = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const {
            search,
            status,
            location,
            organizerId,
            minPrice,
            maxPrice,
            startDate,
            endDate,
            availableOnly,
            sortBy = "createdAt",
            sortOrder = "desc",
            page = 1,
            limit = 10,
        } = req.query as unknown as {
            search?: string;
            status?: "draft" | "active";
            location?: string;
            organizerId?: string;
            minPrice?: number;
            maxPrice?: number;
            startDate?: Date;
            endDate?: Date;
            availableOnly?: boolean;
            sortBy?: "createdAt" | "startTime" | "price" | "name" | "availableSeats";
            sortOrder?: "asc" | "desc";
            page?: number;
            limit?: number;
        };

        const where: Prisma.EventWhereInput = {};

        // Public callers only see active events; organizers may filter their own drafts
        if (status === "draft" && req.user?.role === "ORGANIZER") {
            where.status = "draft";
            where.organizerId = req.user.id;
        } else if (status === "active") {
            where.status = "active";
        } else if (organizerId && req.user?.role === "ORGANIZER" && req.user.id === organizerId) {
            where.organizerId = organizerId;
        } else {
            where.status = "active";
        }

        if (organizerId && !where.organizerId) {
            where.organizerId = organizerId;
        }

        if (search) {
            where.OR = [
                { name: { contains: search, mode: "insensitive" } },
                { shortDescription: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
                { location: { contains: search, mode: "insensitive" } },
            ];
        }

        if (location) {
            where.location = { contains: location, mode: "insensitive" };
        }

        if (minPrice !== undefined || maxPrice !== undefined) {
            where.price = {
                ...(minPrice !== undefined ? { gte: minPrice } : {}),
                ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
            };
        }

        if (startDate !== undefined || endDate !== undefined) {
            where.startTime = {
                ...(startDate !== undefined ? { gte: startDate } : {}),
                ...(endDate !== undefined ? { lte: endDate } : {}),
            };
        }

        if (availableOnly) {
            where.availableSeats = { gt: 0 };
        }

        const skip = (page - 1) * limit;

        const [events, total] = await Promise.all([
            prisma.event.findMany({
                where,
                orderBy: { [sortBy]: sortOrder },
                skip,
                take: limit,
                include: eventInclude,
            }),
            prisma.event.count({ where }),
        ]);

        sendResponse(res, {
            statusCode: 200,
            message: "Events fetched successfully",
            data: events,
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

export const getMyEvents = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const page = Number(req.query.page) || 1;
        const limit = Math.min(Number(req.query.limit) || 10, 100);
        const skip = (page - 1) * limit;

        const where: Prisma.EventWhereInput = { organizerId: req.user.id };

        const [events, total] = await Promise.all([
            prisma.event.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: limit,
                include: eventInclude,
            }),
            prisma.event.count({ where }),
        ]);

        sendResponse(res, {
            statusCode: 200,
            message: "Organizer events fetched successfully",
            data: events,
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

export const getEventById = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const id = getParamString(req, "id");

        const event = await prisma.event.findUnique({
            where: { id },
            include: eventInclude,
        });

        if (!event) {
            throw new AppError(404, "Event not found");
        }

        if (event.status === "draft" && event.organizerId !== req.user?.id) {
            throw new AppError(404, "Event not found");
        }

        sendResponse(res, {
            statusCode: 200,
            message: "Event fetched successfully",
            data: event,
        });
    } catch (error) {
        next(error);
    }
};

const updateEventHandler = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");
        const existingEvent = await assertEventOwnership(id, req.user.id);

        const {
            name,
            shortDescription,
            startTime,
            endTime,
            description,
            status,
            location,
            price,
            totalSeats,
            seat,
            banner,
        } = req.body;

        let seatUpdateData: {
            totalSeats?: number;
            availableSeats?: number;
            seat?: number;
        } = {};

        const requestedTotalSeats = totalSeats ?? (seat !== null ? seat : undefined);
        if (requestedTotalSeats !== undefined) {
            const bookedSeats = Math.max(0, existingEvent.totalSeats - existingEvent.availableSeats);
            if (requestedTotalSeats < bookedSeats) {
                throw new AppError(
                    400,
                    `totalSeats (${requestedTotalSeats}) cannot be less than already booked seats (${bookedSeats})`
                );
            }
            const nextAvailable = requestedTotalSeats - bookedSeats;
            seatUpdateData = {
                totalSeats: requestedTotalSeats,
                availableSeats: nextAvailable,
                seat: nextAvailable,
            };
        }

        const event = await prisma.event.update({
            where: { id },
            data: {
                ...(name !== undefined && { name }),
                ...(shortDescription !== undefined && { shortDescription }),
                ...(startTime !== undefined && { startTime }),
                ...(endTime !== undefined && { endTime }),
                ...(description !== undefined && { description }),
                ...(status !== undefined && { status }),
                ...(location !== undefined && { location }),
                ...(price !== undefined && { price }),
                ...(banner !== undefined && { banner }),
                ...seatUpdateData,
            },
            include: eventInclude,
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Event updated successfully",
            data: event,
        });
    } catch (error) {
        next(error);
    }
};

export const patchEvent = updateEventHandler;
export const putEvent = updateEventHandler;

export const deleteEvent = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");
        await assertEventOwnership(id, req.user.id);

        const activeBookingsCount = await prisma.booking.count({
            where: {
                eventId: id,
                status: { in: ["pending", "confirmed", "booking"] },
            },
        });

        if (activeBookingsCount > 0) {
            throw new AppError(
                409,
                "Cannot delete an event that has active or pending bookings"
            );
        }

        await prisma.$transaction([
            prisma.payment.deleteMany({ where: { eventId: id } }),
            prisma.booking.deleteMany({ where: { eventId: id } }),
            prisma.guest.deleteMany({ where: { eventId: id } }),
            prisma.coupon.deleteMany({ where: { eventId: id } }),
            prisma.event.delete({ where: { id } }),
        ]);

        sendResponse(res, {
            statusCode: 200,
            message: "Event deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};
