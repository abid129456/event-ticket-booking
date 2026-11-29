import { prisma } from "../config/prisma.js";
import { AppError } from "./AppError.js";

/**
 * Loads an event by ID and verifies that the given organizer owns it.
 */
export const assertEventOwnership = async (eventId: string, organizerId: string) => {
    const event = await prisma.event.findUnique({
        where: { id: eventId },
    });

    if (!event) {
        throw new AppError(404, "Event not found");
    }

    if (event.organizerId !== organizerId) {
        throw new AppError(403, "Forbidden: You do not own this event");
    }

    return event;
};
