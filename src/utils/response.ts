import { Response } from "express";

export interface PaginationMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

interface ApiResponseOptions<T> {
    statusCode?: number;
    success?: boolean;
    message: string;
    data?: T;
    meta?: PaginationMeta;
    errors?: unknown;
}

/**
 * Sends a standardized JSON response `{ success, message, data, meta }`.
 */
export const sendResponse = <T>(
    res: Response,
    {
        statusCode = 200,
        success = true,
        message,
        data,
        meta,
        errors,
    }: ApiResponseOptions<T>
): Response => {
    const payload: Record<string, unknown> = {
        success,
        message,
    };

    if (data !== undefined) {
        payload.data = data;
    }

    if (meta !== undefined) {
        payload.meta = meta;
    }

    if (errors !== undefined) {
        payload.errors = errors;
    }

    return res.status(statusCode).json(payload);
};
