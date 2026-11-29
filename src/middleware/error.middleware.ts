import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { Prisma } from "../generated/prisma/index.js";
import { AppError } from "../utils/AppError.js";
import { sendResponse } from "../utils/response.js";

export const notFoundHandler = (req: Request, res: Response): void => {
    sendResponse(res, {
        statusCode: 404,
        success: false,
        message: `Cannot ${req.method} ${req.originalUrl}`,
    });
};

export const globalErrorHandler = (
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
): void => {
    if (err instanceof AppError) {
        sendResponse(res, {
            statusCode: err.statusCode,
            success: false,
            message: err.message,
            errors: err.errors,
        });
        return;
    }

    if (err instanceof ZodError) {
        const formattedErrors = err.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
        }));

        sendResponse(res, {
            statusCode: 400,
            success: false,
            message: "Validation failed",
            errors: formattedErrors,
        });
        return;
    }

    if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === "P2002") {
            sendResponse(res, {
                statusCode: 409,
                success: false,
                message: "Duplicate record violates a unique constraint",
                errors: err.meta,
            });
            return;
        }

        if (err.code === "P2023") {
            sendResponse(res, {
                statusCode: 400,
                success: false,
                message: "Invalid identifier format",
            });
            return;
        }

        if (err.code === "P2025") {
            sendResponse(res, {
                statusCode: 404,
                success: false,
                message: "Requested record was not found",
            });
            return;
        }
    }

    if (err instanceof Error && err.name === "JsonWebTokenError") {
        sendResponse(res, {
            statusCode: 401,
            success: false,
            message: "Invalid authentication token",
        });
        return;
    }

    if (err instanceof Error && err.name === "TokenExpiredError") {
        sendResponse(res, {
            statusCode: 401,
            success: false,
            message: "Authentication token has expired",
        });
        return;
    }

    console.error("Unhandled Error:", err);

    const message = err instanceof Error ? err.message : "Internal Server Error";
    sendResponse(res, {
        statusCode: 500,
        success: false,
        message: message || "Internal Server Error",
    });
};
