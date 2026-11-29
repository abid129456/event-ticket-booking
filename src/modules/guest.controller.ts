import { NextFunction, Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { AppError } from "../utils/AppError.js";
import { assertEventOwnership } from "../utils/ownership.js";
import { getParamString } from "../utils/params.js";
import { sendResponse } from "../utils/response.js";

export const createGuest = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const { name, designation, company, shortDescription, eventId } = req.body;

        await assertEventOwnership(eventId, req.user.id);

        const guest = await prisma.guest.create({
            data: {
                name,
                designation,
                company,
                shortDescription,
                eventId,
            },
        });

        sendResponse(res, {
            statusCode: 201,
            message: "Guest created successfully",
            data: guest,
        });
    } catch (error) {
        next(error);
    }
};

export const getGuests = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const eventId = typeof req.query.eventId === "string" ? req.query.eventId : undefined;

        const guests = await prisma.guest.findMany({
            where: eventId ? { eventId } : undefined,
            orderBy: {
                createdAt: "desc",
            },
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Guests retrieved successfully",
            data: guests,
        });
    } catch (error) {
        next(error);
    }
};

export const getGuestById = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const id = getParamString(req, "id");

        const guest = await prisma.guest.findUnique({
            where: { id },
        });

        if (!guest) {
            throw new AppError(404, "Guest not found");
        }

        sendResponse(res, {
            statusCode: 200,
            message: "Guest retrieved successfully",
            data: guest,
        });
    } catch (error) {
        next(error);
    }
};

export const patchUpdateGuest = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");

        const existingGuest = await prisma.guest.findUnique({
            where: { id },
        });

        if (!existingGuest) {
            throw new AppError(404, "Guest not found");
        }

        await assertEventOwnership(existingGuest.eventId, req.user.id);

        const { name, designation, company, shortDescription, eventId } = req.body;
        if (eventId && eventId !== existingGuest.eventId) {
            await assertEventOwnership(eventId, req.user.id);
        }

        const updatedGuest = await prisma.guest.update({
            where: { id },
            data: {
                ...(name !== undefined && { name }),
                ...(designation !== undefined && { designation }),
                ...(company !== undefined && { company }),
                ...(shortDescription !== undefined && { shortDescription }),
                ...(eventId !== undefined && { eventId }),
            },
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Guest updated successfully",
            data: updatedGuest,
        });
    } catch (error) {
        next(error);
    }
};

export const deleteGuest = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");

        const guest = await prisma.guest.findUnique({
            where: { id },
        });

        if (!guest) {
            throw new AppError(404, "Guest not found");
        }

        await assertEventOwnership(guest.eventId, req.user.id);

        await prisma.guest.delete({
            where: { id },
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Guest deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};
