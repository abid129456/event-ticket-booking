/**
 * Custom application error for predictable HTTP error responses.
 */
export class AppError extends Error {
    public readonly statusCode: number;
    public readonly errors?: unknown;

    constructor(statusCode: number, message: string, errors?: unknown) {
        super(message);
        this.statusCode = statusCode;
        this.errors = errors;
        Object.setPrototypeOf(this, new.target.prototype);
        Error.captureStackTrace(this, this.constructor);
    }
}
