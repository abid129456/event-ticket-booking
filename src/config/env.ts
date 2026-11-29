import dotenv from "dotenv";

dotenv.config();

export const ENV = {
    PORT: process.env.PORT ? Number(process.env.PORT) : 5000,
    NODE_ENV: process.env.NODE_ENV || "development",
    DATABASE_URL: process.env.DATABASE_URL as string,
    JWT_SECRET: process.env.JWT_SECRET!,
    JWT_EXPIRES: process.env.JWT_EXPIRES || "7d",
    RESEND_API_KEY: process.env.RESEND_API_KEY || "",
    EMAIL_FROM: process.env.EMAIL_FROM || "Event Booking <onboarding@resend.dev>",
    CORS_ORIGIN: process.env.CORS_ORIGIN || "*",
};
