import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { ENV } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { UserRole } from "../generated/prisma/index.js";
import { AppError } from "../utils/AppError.js";

export interface AuthRequest extends Request {
    user?: {
        id: string;
        role: UserRole;
        email: string;
    };
}

interface CustomJwtPayload extends JwtPayload {
    userId?: string;
    id?: string;
    role?: UserRole;
    email?: string;
}

export const verifyAuth = async (
    req: AuthRequest,
    _res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            throw new AppError(401, "Unauthorized: No token provided");
        }

        const token = authHeader.split(" ")[1];
        if (!token) {
            throw new AppError(401, "Unauthorized: Invalid token format");
        }

        const decoded = jwt.verify(token, ENV.JWT_SECRET) as CustomJwtPayload;
        const userId = decoded.userId || decoded.id;

        if (!userId) {
            throw new AppError(401, "Unauthorized: Invalid token payload");
        }

        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                role: true,
                email: true,
                status: true,
            },
        });

        if (!user) {
            throw new AppError(401, "Unauthorized: User no longer exists");
        }

        if (user.status !== "active") {
            throw new AppError(403, "Forbidden: Account is not active");
        }

        req.user = {
            id: user.id,
            role: user.role,
            email: user.email,
        };

        next();
    } catch (error) {
        if (error instanceof AppError) {
            next(error);
            return;
        }
        next(new AppError(401, "Unauthorized: Invalid or expired token"));
    }
};

/**
 * Optional authentication middleware: attaches `req.user` when a valid Bearer token is present,
 * otherwise proceeds anonymously without error.
 */
export const optionalAuth = async (
    req: AuthRequest,
    _res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            next();
            return;
        }

        const token = authHeader.split(" ")[1];
        if (!token) {
            next();
            return;
        }

        const decoded = jwt.verify(token, ENV.JWT_SECRET) as CustomJwtPayload;
        const userId = decoded.userId || decoded.id;
        if (!userId) {
            next();
            return;
        }

        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                role: true,
                email: true,
                status: true,
            },
        });

        if (user && user.status === "active") {
            req.user = {
                id: user.id,
                role: user.role,
                email: user.email,
            };
        }

        next();
    } catch {
        next();
    }
};

/**
 * Role-based access control middleware.
 */
export const authorizeRoles = (...allowedRoles: UserRole[]) => {
    return (req: AuthRequest, _res: Response, next: NextFunction): void => {
        if (!req.user) {
            next(new AppError(401, "Unauthorized: Authentication required"));
            return;
        }

        if (!allowedRoles.includes(req.user.role)) {
            next(
                new AppError(
                    403,
                    `Forbidden: Requires role ${allowedRoles.join(" or ")}`
                )
            );
            return;
        }

        next();
    };
};
