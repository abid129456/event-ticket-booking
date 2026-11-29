import { Request } from "express";
import { AppError } from "./AppError.js";

/**
 * Extracts a single string route parameter from Express 5 `req.params`.
 */
export const getParamString = (req: Request, name = "id"): string => {
    const value = req.params[name];
    if (Array.isArray(value)) {
        if (!value[0]) {
            throw new AppError(400, `Missing route parameter: ${name}`);
        }
        return value[0];
    }
    if (!value) {
        throw new AppError(400, `Missing route parameter: ${name}`);
    }
    return value;
};
