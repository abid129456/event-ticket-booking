import bcrypt from "bcrypt";
import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ENV } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { emailService } from "../services/email.service.js";
import { AppError } from "../utils/AppError.js";
import { sendResponse } from "../utils/response.js";

const userSelectWithoutPassword = {
    id: true,
    firstName: true,
    lastName: true,
    email: true,
    phone: true,
    designation: true,
    status: true,
    emailVerification: true,
    role: true,
    createdAt: true,
    updatedAt: true,
} as const;

export const register = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { firstName, lastName, email, password, phone, designation, role } = req.body;

        const existing = await prisma.user.findFirst({
            where: {
                OR: [{ email }, { phone }],
            },
        });

        if (existing) {
            throw new AppError(409, "Email or phone is already registered");
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                firstName,
                lastName,
                email,
                phone,
                password: hashedPassword,
                designation: designation ?? null,
                role,
            },
            select: userSelectWithoutPassword,
        });

        void emailService.sendRegistrationEmail({
            to: user.email,
            firstName: user.firstName,
            role: user.role,
        });

        sendResponse(res, {
            statusCode: 201,
            message: "Account created successfully",
            data: user,
        });
    } catch (error) {
        next(error);
    }
};

export const login = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { email, password } = req.body;

        const existingUser = await prisma.user.findUnique({
            where: { email },
        });

        if (!existingUser) {
            throw new AppError(401, "Invalid email or password");
        }

        const passwordMatch = await bcrypt.compare(password, existingUser.password);
        if (!passwordMatch) {
            throw new AppError(401, "Invalid email or password");
        }

        if (existingUser.status !== "active") {
            throw new AppError(403, "Your account is not active");
        }

        const token = jwt.sign(
            {
                userId: existingUser.id,
                role: existingUser.role,
                email: existingUser.email,
            },
            ENV.JWT_SECRET,
            {
                expiresIn: ENV.JWT_EXPIRES as jwt.SignOptions["expiresIn"],
            }
        );

        const { password: _hidden, ...userWithoutPassword } = existingUser;

        sendResponse(res, {
            statusCode: 200,
            message: "Login successful",
            data: {
                user: userWithoutPassword,
                token,
            },
        });
    } catch (error) {
        next(error);
    }
};

export const me = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized: User not found");
        }

        const userData = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: userSelectWithoutPassword,
        });

        if (!userData) {
            throw new AppError(404, "User not found");
        }

        sendResponse(res, {
            statusCode: 200,
            message: "User profile fetched successfully",
            data: userData,
        });
    } catch (error) {
        next(error);
    }
};

export const putMe = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        if (!req.user?.id) {
            throw new AppError(401, "Unauthorized: User not found");
        }

        const { firstName, lastName, email, password, phone, designation } = req.body;

        const updateData: {
            firstName?: string;
            lastName?: string;
            email?: string;
            phone?: string;
            password?: string;
            designation?: string | null;
        } = {};

        if (firstName !== undefined) updateData.firstName = firstName;
        if (lastName !== undefined) updateData.lastName = lastName;
        if (email !== undefined) updateData.email = email;
        if (phone !== undefined) updateData.phone = phone;
        if (designation !== undefined) updateData.designation = designation;
        if (password !== undefined) {
            updateData.password = await bcrypt.hash(password, 10);
        }

        const updatedUser = await prisma.user.update({
            where: { id: req.user.id },
            data: updateData,
            select: userSelectWithoutPassword,
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Profile updated successfully",
            data: updatedUser,
        });
    } catch (error) {
        next(error);
    }
};
