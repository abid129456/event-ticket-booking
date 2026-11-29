import { Resend } from "resend";
import { ENV } from "../config/env.js";

let resendClient: Resend | null = null;

const getResendClient = (): Resend | null => {
    if (!ENV.RESEND_API_KEY) {
        return null;
    }
    if (!resendClient) {
        resendClient = new Resend(ENV.RESEND_API_KEY);
    }
    return resendClient;
};

interface SendEmailPayload {
    to: string;
    subject: string;
    html: string;
}

const sendSafeEmail = async ({ to, subject, html }: SendEmailPayload): Promise<void> => {
    try {
        const client = getResendClient();
        if (!client) {
            console.warn(`[Email skipped] RESEND_API_KEY is not configured. Intended recipient: ${to} (${subject})`);
            return;
        }

        const { error } = await client.emails.send({
            from: ENV.EMAIL_FROM,
            to,
            subject,
            html,
        });

        if (error) {
            console.error("[Email error] Resend returned an error:", error);
        }
    } catch (error) {
        console.error("[Email error] Failed to send email via Resend:", error);
    }
};

export const emailService = {
    sendRegistrationEmail: async (params: {
        to: string;
        firstName: string;
        role: string;
    }): Promise<void> => {
        await sendSafeEmail({
            to: params.to,
            subject: "Welcome to Event Ticket Booking",
            html: `
                <h2>Welcome, ${params.firstName}!</h2>
                <p>Your account has been created with the role <strong>${params.role}</strong>.</p>
                <p>You can now sign in and explore upcoming events.</p>
            `,
        });
    },

    sendBookingConfirmationEmail: async (params: {
        to: string;
        firstName: string;
        eventName: string;
        bookingId: string;
        quantity: number;
        totalPrice: number;
        startTime?: Date | null;
        location?: string | null;
    }): Promise<void> => {
        const dateText = params.startTime ? new Date(params.startTime).toUTCString() : "TBA";
        const locationText = params.location || "TBA";

        await sendSafeEmail({
            to: params.to,
            subject: `Booking Confirmed: ${params.eventName}`,
            html: `
                <h2>Booking Confirmed</h2>
                <p>Hi ${params.firstName}, your ticket booking is confirmed.</p>
                <ul>
                    <li><strong>Booking ID:</strong> ${params.bookingId}</li>
                    <li><strong>Event:</strong> ${params.eventName}</li>
                    <li><strong>Date:</strong> ${dateText}</li>
                    <li><strong>Location:</strong> ${locationText}</li>
                    <li><strong>Seats Booked:</strong> ${params.quantity}</li>
                    <li><strong>Total Price:</strong> ${params.totalPrice}</li>
                </ul>
            `,
        });
    },

    sendBookingCancellationEmail: async (params: {
        to: string;
        firstName: string;
        eventName: string;
        bookingId: string;
        quantity: number;
    }): Promise<void> => {
        await sendSafeEmail({
            to: params.to,
            subject: `Booking Cancelled: ${params.eventName}`,
            html: `
                <h2>Booking Cancelled</h2>
                <p>Hi ${params.firstName}, your booking has been cancelled.</p>
                <ul>
                    <li><strong>Booking ID:</strong> ${params.bookingId}</li>
                    <li><strong>Event:</strong> ${params.eventName}</li>
                    <li><strong>Seats Released:</strong> ${params.quantity}</li>
                </ul>
            `,
        });
    },
};
