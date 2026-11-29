import cors from "cors";
import express, { Application, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import { ENV } from "./config/env.js";
import { globalErrorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import authRoutes from "./routes/auth.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import couponRoutes from "./routes/coupon.routes.js";
import eventRoutes from "./routes/event.routes.js";
import guestRoutes from "./routes/guest.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import userRoutes from "./routes/user.routes.js";
import { sendResponse } from "./utils/response.js";

const app: Application = express();

// Security headers
app.use(helmet());

// CORS
app.use(
    cors({
        origin: ENV.CORS_ORIGIN === "*" ? true : ENV.CORS_ORIGIN.split(",").map((o) => o.trim()),
        credentials: true,
    })
);

// Rate limiting
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests, please try again later",
    },
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many authentication attempts, please try again later",
    },
});

app.use("/api", apiLimiter);

// HTTP request logger
if (ENV.NODE_ENV !== "test") {
    app.use(morgan("dev"));
}

// Body parsers
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/health", (_req: Request, res: Response) => {
    sendResponse(res, {
        statusCode: 200,
        message: "Server is healthy",
        data: {
            status: "OK",
            timestamp: new Date().toISOString(),
        },
    });
});

// API routes
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/guests", guestRoutes);
app.use("/api/coupons", couponRoutes);

// 404 & Global error handlers
app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
