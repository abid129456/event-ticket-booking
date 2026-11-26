
import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";

export const createEvent = async (req: Request, res: Response) => {
    try {
        const {
            name,
            shortDescription,
            startTime,
            endTime,
            description,
            status,
            location,
            price,
            seat,
            banner
        } = req.body;

        if (!name || !shortDescription) {
            return res.status(400).json({
                success: false,
                message: "Name and shortDescription are required"
            });
        }

        const event = await prisma.event.create({
            data: {
                name,
                shortDescription,
                startTime: startTime ? new Date(startTime) : null,
                endTime: endTime ? new Date(endTime) : null,
                description,
                status,
                location,
                price: price !== undefined ? Number(price) : null,
                seat: seat !== undefined ? Number(seat) : null,
                banner
            }
        });

        return res.status(201).json({
            success: true,
            message: "Event created successfully",
            data: event
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};


//get all event

export const getAllEvents = async (req: Request, res: Response) => {
    try {
        const events = await prisma.event.findMany({
            orderBy: {
                createdAt: "desc"
            }
        });

        return res.status(200).json({
            success: true,
            message: "Events fetched successfully",
            data: events
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};


//single id diye tar data ber kora 

export const getEventById = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const event = await prisma.event.findUnique({
            where: { 
                id: id
            }
        });

        if (!event) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Event fetched successfully",
            data: event
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};


//patch event


export const patchEvent = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const {
            name,
            shortDescription,
            startTime,
            endTime,
            description,
            status,
            location,
            price,
            seat,
            banner
        } = req.body;

        const event = await prisma.event.update({
            where: { id },
            data: {
                ...(name !== undefined && { name }),
                ...(shortDescription !== undefined && { shortDescription }),
                ...(startTime !== undefined && {
                    startTime: startTime ? new Date(startTime) : null
                }),
                ...(endTime !== undefined && {
                    endTime: endTime ? new Date(endTime) : null
                }),
                ...(description !== undefined && { description }),
                ...(status !== undefined && { status }),
                ...(location !== undefined && { location }),
                ...(price !== undefined && {
                    price: price === null ? null : Number(price)
                }),
                ...(seat !== undefined && {
                    seat: seat === null ? null : Number(seat)
                }),
                ...(banner !== undefined && { banner })
            }
        });

        return res.status(200).json({
            success: true,
            message: "Event updated successfully",
            data: event
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};


//put event

export const putEvent = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const {
            name,
            shortDescription,
            startTime,
            endTime,
            description,
            status,
            location,
            price,
            seat,
            banner
        } = req.body;

        const event = await prisma.event.update({
            where: { id },
            data: {
                name,
                shortDescription,
                startTime: startTime ? new Date(startTime) : undefined,
                endTime: endTime ? new Date(endTime) : undefined,
                description,
                status,
                location,
                price: price !== undefined ? Number(price) : undefined,
                seat: seat !== undefined ? Number(seat) : undefined,
                banner
            }
        });

        return res.status(200).json({
            success: true,
            message: "Event updated successfully",
            data: event
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};

// delete event

export const deleteEvent = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        await prisma.event.delete({
            where: { id }
        });

        return res.status(200).json({
            success: true,
            message: "Event deleted successfully"
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};