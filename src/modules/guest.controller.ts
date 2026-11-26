
import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";

// Create Guest
export const createGuest = async (req: Request, res: Response) => {
    try {
        const {
            name,
            designation,
            company,
            shortDescription,
            eventId
        } = req.body;

        if (!name || !designation || !company || !shortDescription || !eventId) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const guest = await prisma.guest.create({
            data: {
                name,
                designation,
                company,
                shortDescription,
                eventId
            }
        });

        return res.status(201).json({
            success: true,
            message: "Guest created successfully",
            data: guest
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to create guest"
        });
    }
};



// Get All Guests
export const getGuests = async (req: Request, res: Response) => {
    try {
        const guests = await prisma.guest.findMany({
            orderBy: {
                createdAt: "desc"
            }
        });

        return res.status(200).json({
            success: true,
            message: "Guests retrieved successfully",
            data: guests
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to get guests"
        });
    }
};



// Get Guest By ID
export const getGuestById = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const guest = await prisma.guest.findUnique({
            where: { id }
        });

        if (!guest) {
            return res.status(404).json({
                success: false,
                message: "Guest not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Guest retrieved successfully",
            data: guest
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to get guest"
        });
    }
};



// Update Guest patch
export const patchUpdateGuest = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const guest = await prisma.guest.findUnique({
            where: { id }
        });

        if (!guest) {
            return res.status(404).json({
                success: false,
                message: "Guest not found"
            });
        }

        const updatedGuest = await prisma.guest.update({
            where: { id },
            data: req.body
        });

        return res.status(200).json({
            success: true,
            message: "Guest updated successfully",
            data: updatedGuest
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to update guest"
        });
    }
};



// Delete Guest
export const deleteGuest = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const guest = await prisma.guest.findUnique({
            where: { id }
        });

        if (!guest) {
            return res.status(404).json({
                success: false,
                message: "Guest not found"
            });
        }

        await prisma.guest.delete({
            where: { id }
        });

        return res.status(200).json({
            success: true,
            message: "Guest deleted successfully"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to delete guest"
        });
    }
};
