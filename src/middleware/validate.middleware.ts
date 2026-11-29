import { NextFunction, Request, Response } from "express";
import { z } from "zod";

interface RequestSchema {
    body?: z.ZodType;
    query?: z.ZodType;
    params?: z.ZodType;
}

/**
 * Validates `req.body`, `req.query`, and `req.params` using Zod schemas.
 */
export const validateRequest = (schemas: RequestSchema) => {
    return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
        try {
            if (schemas.params) {
                req.params = (await schemas.params.parseAsync(req.params)) as Request["params"];
            }
            if (schemas.query) {
                const parsedQuery = await schemas.query.parseAsync(req.query);
                Object.defineProperty(req, "query", {
                    value: parsedQuery,
                    writable: true,
                    enumerable: true,
                    configurable: true,
                });
            }
            if (schemas.body) {
                req.body = await schemas.body.parseAsync(req.body);
            }
            next();
        } catch (error) {
            next(error);
        }
    };
};
