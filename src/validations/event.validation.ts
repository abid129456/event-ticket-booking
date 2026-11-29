import { z } from "zod";
import { objectIdSchema } from "./common.validation.js";

const nullableDateSchema = z.preprocess(
    (val) => (val === "" ? null : val),
    z.union([z.null(), z.coerce.date()])
);

export const createEventSchema = z
    .object({
        name: z.string().trim().min(1, "Event name is required"),
        shortDescription: z.string().trim().min(1, "Short description is required"),
        startTime: nullableDateSchema.optional(),
        endTime: nullableDateSchema.optional(),
        description: z.string().trim().optional().nullable(),
        status: z.enum(["draft", "active"]).optional().default("active"),
        location: z.string().trim().optional().nullable(),
        price: z.coerce.number().int().min(0, "Price must be >= 0").optional().nullable(),
        totalSeats: z.coerce.number().int().min(0, "totalSeats must be >= 0").optional(),
        seat: z.coerce.number().int().min(0, "seat must be >= 0").optional().nullable(),
        banner: z.string().trim().optional().nullable(),
    })
    .refine(
        (data) => {
            if (data.startTime && data.endTime) {
                return data.endTime >= data.startTime;
            }
            return true;
        },
        { message: "endTime must be after or equal to startTime", path: ["endTime"] }
    );

export const updateEventSchema = z
    .object({
        name: z.string().trim().min(1, "Event name cannot be empty").optional(),
        shortDescription: z.string().trim().min(1, "Short description cannot be empty").optional(),
        startTime: nullableDateSchema.optional(),
        endTime: nullableDateSchema.optional(),
        description: z.string().trim().optional().nullable(),
        status: z.enum(["draft", "active"]).optional(),
        location: z.string().trim().optional().nullable(),
        price: z.coerce.number().int().min(0, "Price must be >= 0").optional().nullable(),
        totalSeats: z.coerce.number().int().min(0, "totalSeats must be >= 0").optional(),
        seat: z.coerce.number().int().min(0, "seat must be >= 0").optional().nullable(),
        banner: z.string().trim().optional().nullable(),
    })
    .refine(
        (data) => {
            if (data.startTime && data.endTime) {
                return data.endTime >= data.startTime;
            }
            return true;
        },
        { message: "endTime must be after or equal to startTime", path: ["endTime"] }
    );

export const listEventsQuerySchema = z.object({
    search: z.string().trim().optional(),
    status: z.enum(["draft", "active"]).optional(),
    location: z.string().trim().optional(),
    organizerId: objectIdSchema.optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    availableOnly: z
        .enum(["true", "false"])
        .transform((val) => val === "true")
        .optional(),
    sortBy: z
        .enum(["createdAt", "startTime", "price", "name", "availableSeats"])
        .optional()
        .default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});
