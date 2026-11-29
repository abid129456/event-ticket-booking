import { z } from "zod";
import { objectIdSchema } from "./common.validation.js";

export const createBookingSchema = z
    .object({
        eventId: objectIdSchema,
        quantity: z.coerce
            .number()
            .int()
            .min(1, "Quantity must be at least 1")
            .max(20, "Maximum 20 seats per booking")
            .optional(),
        seatsBooked: z.coerce
            .number()
            .int()
            .min(1, "seatsBooked must be at least 1")
            .max(20, "Maximum 20 seats per booking")
            .optional(),
        couponId: objectIdSchema.optional(),
        couponCode: z.string().trim().min(1).optional(),
        status: z.enum(["pending", "confirmed"]).optional().default("confirmed"),
    })
    .transform(({ seatsBooked, quantity, ...rest }) => ({
        ...rest,
        quantity: quantity ?? seatsBooked ?? 1,
    }));

export const listBookingsQuerySchema = z.object({
    eventId: objectIdSchema.optional(),
    status: z.enum(["pending", "confirmed", "booking", "cancelled"]).optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});
