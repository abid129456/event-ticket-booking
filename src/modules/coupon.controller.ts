
import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";

// Create Coupon
export const createCoupon = async (req: Request, res: Response) => {
    try {
        const { code, discount, eventId } = req.body;

        if (!code || discount === undefined || !eventId) {
            return res.status(400).json({
                success: false,
                message: "Code, discount and eventId are required"
            });
        }

        const coupon = await prisma.coupon.create({
            data: {
                code,
                discount: Number(discount),
                eventId
            }
        });

        return res.status(201).json({
            success: true,
            message: "Coupon created successfully",
            data: coupon
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to create coupon"
        });
    }
};



// Get All Coupons
export const getCoupons = async (req: Request, res: Response) => {
    try {
        const coupons = await prisma.coupon.findMany({
            orderBy: {
                createdAt: "desc"
            }
        });

        return res.status(200).json({
            success: true,
            message: "Coupons retrieved successfully",
            data: coupons
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to get coupons"
        });
    }
};



// Get Coupon By ID
export const getCouponById = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const coupon = await prisma.coupon.findUnique({
            where: { id }
        });

        if (!coupon) {
            return res.status(404).json({
                success: false,
                message: "Coupon not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Coupon retrieved successfully",
            data: coupon
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to get coupon"
        });
    }
};



// Update Coupon patch
export const updateCoupon = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const coupon = await prisma.coupon.findUnique({
            where: { id }
        });

        if (!coupon) {
            return res.status(404).json({
                success: false,
                message: "Coupon not found"
            });
        }

        const { code, discount, eventId } = req.body;

        const updatedCoupon = await prisma.coupon.update({
            where: { id },
            data: {
                code,
                discount: discount !== undefined ? Number(discount) : undefined,
                eventId
            }
        });

        return res.status(200).json({
            success: true,
            message: "Coupon updated successfully",
            data: updatedCoupon
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to update coupon"
        });
    }
};


// Delete Coupon
export const deleteCoupon = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const coupon = await prisma.coupon.findUnique({
            where: { id }
        });

        if (!coupon) {
            return res.status(404).json({
                success: false,
                message: "Coupon not found"
            });
        }

        await prisma.coupon.delete({
            where: { id }
        });

        return res.status(200).json({
            success: true,
            message: "Coupon deleted successfully"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to delete coupon"
        });
    }
};