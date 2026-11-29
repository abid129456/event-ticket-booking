import { NextFunction, Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { AppError } from "../utils/AppError.js";
import { assertEventOwnership } from "../utils/ownership.js";
import { getParamString } from "../utils/params.js";
import { sendResponse } from "../utils/response.js";

export const createCoupon = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const { code, discount, eventId } = req.body;

        await assertEventOwnership(eventId, req.user.id);

        const existingCoupon = await prisma.coupon.findFirst({
            where: {
                eventId,
                code,
            },
        });

        if (existingCoupon) {
            throw new AppError(409, "Coupon code already exists for this event");
        }

        const coupon = await prisma.coupon.create({
            data: {
                code,
                discount,
                eventId,
            },
        });

        sendResponse(res, {
            statusCode: 201,
            message: "Coupon created successfully",
            data: coupon,
        });
    } catch (error) {
        next(error);
    }
};

export const getCoupons = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const eventId = typeof req.query.eventId === "string" ? req.query.eventId : undefined;

        const coupons = await prisma.coupon.findMany({
            where: eventId ? { eventId } : undefined,
            orderBy: {
                createdAt: "desc",
            },
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Coupons retrieved successfully",
            data: coupons,
        });
    } catch (error) {
        next(error);
    }
};

export const getCouponById = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const id = getParamString(req, "id");

        const coupon = await prisma.coupon.findUnique({
            where: { id },
        });

        if (!coupon) {
            throw new AppError(404, "Coupon not found");
        }

        sendResponse(res, {
            statusCode: 200,
            message: "Coupon retrieved successfully",
            data: coupon,
        });
    } catch (error) {
        next(error);
    }
};

export const updateCoupon = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");

        const existingCoupon = await prisma.coupon.findUnique({
            where: { id },
        });

        if (!existingCoupon) {
            throw new AppError(404, "Coupon not found");
        }

        await assertEventOwnership(existingCoupon.eventId, req.user.id);

        const { code, discount, eventId } = req.body;
        const targetEventId = eventId ?? existingCoupon.eventId;

        if (eventId && eventId !== existingCoupon.eventId) {
            await assertEventOwnership(eventId, req.user.id);
        }

        if (code && (code !== existingCoupon.code || targetEventId !== existingCoupon.eventId)) {
            const duplicate = await prisma.coupon.findFirst({
                where: {
                    eventId: targetEventId,
                    code,
                    id: { not: id },
                },
            });
            if (duplicate) {
                throw new AppError(409, "Coupon code already exists for this event");
            }
        }

        const updatedCoupon = await prisma.coupon.update({
            where: { id },
            data: {
                ...(code !== undefined && { code }),
                ...(discount !== undefined && { discount }),
                ...(eventId !== undefined && { eventId }),
            },
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Coupon updated successfully",
            data: updatedCoupon,
        });
    } catch (error) {
        next(error);
    }
};

export const deleteCoupon = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized");
        }

        const id = getParamString(req, "id");

        const coupon = await prisma.coupon.findUnique({
            where: { id },
        });

        if (!coupon) {
            throw new AppError(404, "Coupon not found");
        }

        await assertEventOwnership(coupon.eventId, req.user.id);

        await prisma.coupon.delete({
            where: { id },
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Coupon deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};
