import { z } from "zod";

export const registerSchema = z.object({
    firstName: z.string().trim().min(1, "First name is required"),
    lastName: z.string().trim().min(1, "Last name is required"),
    email: z.string().trim().email("Invalid email address").toLowerCase(),
    password: z.string().min(6, "Password must be at least 6 characters"),
    phone: z.string().trim().min(6, "Phone number is required"),
    designation: z.string().trim().optional(),
    role: z.enum(["ATTENDEE", "ORGANIZER"]).optional().default("ATTENDEE"),
});

export const loginSchema = z.object({
    email: z.string().trim().email("Invalid email address").toLowerCase(),
    password: z.string().min(1, "Password is required"),
});

export const updateProfileSchema = z
    .object({
        firstName: z.string().trim().min(1, "First name cannot be empty").optional(),
        lastName: z.string().trim().min(1, "Last name cannot be empty").optional(),
        email: z.string().trim().email("Invalid email address").toLowerCase().optional(),
        phone: z.string().trim().min(6, "Phone number must be at least 6 characters").optional(),
        password: z.string().min(6, "Password must be at least 6 characters").optional(),
        designation: z.string().trim().nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field is required to update profile",
    });
