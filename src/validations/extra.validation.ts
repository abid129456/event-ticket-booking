import { z } from "zod";
import { objectIdSchema } from "./common.validation.js";

export const createGuestSchema = z.object({
    name: z.string().trim().min(1, "Guest name is required"),
    designation: z.string().trim().min(1, "Designation is required"),
    company: z.string().trim().min(1, "Company is required"),
    shortDescription: z.string().trim().min(1, "Short description is required"),
    eventId: objectIdSchema,
});

export const updateGuestSchema = z
    .object({
        name: z.string().trim().min(1).optional(),
        designation: z.string().trim().min(1).optional(),
        company: z.string().trim().min(1).optional(),
        shortDescription: z.string().trim().min(1).optional(),
        eventId: objectIdSchema.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field is required to update guest",
    });

export const createCouponSchema = z.object({
    code: z.string().trim().min(1, "Coupon code is required").toUpperCase(),
    discount: z.coerce.number().int().min(1, "Discount must be at least 1"),
    eventId: objectIdSchema,
});

export const updateCouponSchema = z
    .object({
        code: z.string().trim().min(1).toUpperCase().optional(),
        discount: z.coerce.number().int().min(1).optional(),
        eventId: objectIdSchema.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field is required to update coupon",
    });

export const createPaymentSchema = z.object({
    bookingId: objectIdSchema,
    couponId: objectIdSchema.optional(),
    price: z.coerce.number().int().min(0).optional(),
});

export const updatePaymentStatusSchema = z.object({
    status: z.enum(["paid", "rejected"]),
});
