import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import jwt from "jsonwebtoken";
import type { Application } from "express";
import type { PrismaClient } from "../src/generated/prisma/index.js";

let app: Application;
let prisma: PrismaClient;
let ENV: { JWT_SECRET: string };
let server: http.Server;
let baseUrl: string;

const ORGANIZER_ID = "65f111111111111111111111";
const OTHER_ORGANIZER_ID = "65f222222222222222222222";
const ATTENDEE_ID = "65f333333333333333333333";
const EVENT_ID = "65f444444444444444444444";
const BOOKING_ID = "65f555555555555555555555";
const COUPON_ID = "65f666666666666666666666";

const restorers: Array<() => void> = [];

const stubMethod = <T extends object, K extends keyof T>(
    target: T,
    key: K,
    impl: (...args: any[]) => any
) => {
    const hadOwn = Object.prototype.hasOwnProperty.call(target, key);
    const prevDescriptor = Object.getOwnPropertyDescriptor(target, key);

    Object.defineProperty(target, key, {
        value: impl,
        writable: true,
        configurable: true,
        enumerable: true,
    });

    restorers.push(() => {
        if (hadOwn && prevDescriptor) {
            Object.defineProperty(target, key, prevDescriptor);
        } else {
            delete (target as Record<PropertyKey, unknown>)[key];
        }
    });
};

const restoreStubs = () => {
    while (restorers.length > 0) {
        const restore = restorers.pop();
        restore?.();
    }
};

const signTestToken = (userId: string, role: "ORGANIZER" | "ATTENDEE", email: string) =>
    jwt.sign({ userId, role, email }, ENV.JWT_SECRET, { expiresIn: "1h" });

const requestJson = async (
    path: string,
    options: {
        method?: string;
        token?: string;
        body?: unknown;
    } = {}
) => {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) {
        headers["content-type"] = "application/json";
    }
    if (options.token) {
        headers.authorization = `Bearer ${options.token}`;
    }

    const res = await fetch(`${baseUrl}${path}`, {
        method: options.method ?? "GET",
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, body: json };
};

describe("Event & Ticket Booking REST API", () => {
    before(async () => {
        process.env.NODE_ENV = "test";
        process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-key-for-unit-tests";
        process.env.JWT_EXPIRES = process.env.JWT_EXPIRES || "1h";

        const appMod = await import("../src/app.js");
        const prismaMod = await import("../src/config/prisma.js");
        const envMod = await import("../src/config/env.js");

        app = appMod.default;
        prisma = prismaMod.prisma;
        ENV = envMod.ENV;

        await new Promise<void>((resolve) => {
            server = app.listen(0, "127.0.0.1", () => {
                const addr = server.address() as AddressInfo;
                baseUrl = `http://127.0.0.1:${addr.port}`;
                resolve();
            });
        });
    });

    after(async () => {
        restoreStubs();
        await new Promise<void>((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        });
    });

    beforeEach(() => {
        restoreStubs();
    });

    it("GET /health returns standardized response", async () => {
        const res = await requestJson("/health");
        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.message, "Server is healthy");
        assert.equal((res.body.data as Record<string, unknown>).status, "OK");
    });

    it("POST /api/auth/register rejects invalid payload with Zod errors", async () => {
        const res = await requestJson("/api/auth/register", {
            method: "POST",
            body: {
                firstName: "",
                email: "not-an-email",
                password: "123",
            },
        });

        assert.equal(res.status, 400);
        assert.equal(res.body.success, false);
        assert.equal(res.body.message, "Validation failed");
        assert.ok(Array.isArray(res.body.errors));
    });

    it("GET /api/auth/me rejects missing token with 401", async () => {
        const res = await requestJson("/api/auth/me");
        assert.equal(res.status, 401);
        assert.equal(res.body.success, false);
    });

    it("POST /api/events enforces ORGANIZER role and rejects ATTENDEE with 403", async () => {
        stubMethod(prisma.user, "findUnique", async () => ({
            id: ATTENDEE_ID,
            role: "ATTENDEE",
            email: "attendee@example.com",
            status: "active",
        }));

        const attendeeToken = signTestToken(ATTENDEE_ID, "ATTENDEE", "attendee@example.com");
        const res = await requestJson("/api/events", {
            method: "POST",
            token: attendeeToken,
            body: {
                name: "Tech Conf",
                shortDescription: "Annual tech summit",
                totalSeats: 100,
            },
        });

        assert.equal(res.status, 403);
        assert.equal(res.body.success, false);
    });

    it("POST /api/events creates event with availableSeats === totalSeats for ORGANIZER", async () => {
        stubMethod(prisma.user, "findUnique", async () => ({
            id: ORGANIZER_ID,
            role: "ORGANIZER",
            email: "org@example.com",
            status: "active",
        }));

        let capturedCreateData: Record<string, unknown> | undefined;
        stubMethod(prisma.event, "create", async (args: { data: Record<string, unknown> }) => {
            capturedCreateData = args.data;
            return {
                id: EVENT_ID,
                ...args.data,
                organizer: {
                    id: ORGANIZER_ID,
                    firstName: "Org",
                    lastName: "One",
                    email: "org@example.com",
                    designation: null,
                },
                guests: [],
            };
        });

        const orgToken = signTestToken(ORGANIZER_ID, "ORGANIZER", "org@example.com");
        const res = await requestJson("/api/events", {
            method: "POST",
            token: orgToken,
            body: {
                name: "Node Summit",
                shortDescription: "Backend conference",
                totalSeats: 50,
                price: 1000,
            },
        });

        assert.equal(res.status, 201);
        assert.equal(res.body.success, true);
        assert.equal(capturedCreateData?.organizerId, ORGANIZER_ID);
        assert.equal(capturedCreateData?.totalSeats, 50);
        assert.equal(capturedCreateData?.availableSeats, 50);
    });

    it("PATCH /api/events/:id rejects non-owning ORGANIZER with 403", async () => {
        stubMethod(prisma.user, "findUnique", async () => ({
            id: OTHER_ORGANIZER_ID,
            role: "ORGANIZER",
            email: "other@example.com",
            status: "active",
        }));

        stubMethod(prisma.event, "findUnique", async () => ({
            id: EVENT_ID,
            organizerId: ORGANIZER_ID,
            totalSeats: 50,
            availableSeats: 50,
        }));

        const otherOrgToken = signTestToken(OTHER_ORGANIZER_ID, "ORGANIZER", "other@example.com");
        const res = await requestJson(`/api/events/${EVENT_ID}`, {
            method: "PATCH",
            token: otherOrgToken,
            body: { name: "Hijacked Event" },
        });

        assert.equal(res.status, 403);
        assert.equal(res.body.success, false);
    });

    it("GET /api/events returns paginated results with meta", async () => {
        stubMethod(prisma.event, "findMany", async () => [
            {
                id: EVENT_ID,
                name: "Node Summit",
                shortDescription: "Backend conference",
                status: "active",
                price: 1000,
                totalSeats: 50,
                availableSeats: 45,
            },
        ]);
        stubMethod(prisma.event, "count", async () => 1);

        const res = await requestJson("/api/events?search=Node&page=1&limit=5");
        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);
        assert.ok(Array.isArray(res.body.data));
        assert.deepEqual(res.body.meta, {
            page: 1,
            limit: 5,
            total: 1,
            totalPages: 1,
        });
    });

    it("POST /api/bookings validates seats, calculates coupon totalPrice, and handles standalone MongoDB fallback", async () => {
        stubMethod(prisma.user, "findUnique", async () => ({
            id: ATTENDEE_ID,
            role: "ATTENDEE",
            email: "attendee@example.com",
            firstName: "Alice",
            status: "active",
        }));

        const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        stubMethod(prisma.event, "findUnique", async () => ({
            id: EVENT_ID,
            name: "Node Summit",
            status: "active",
            startTime: futureDate,
            endTime: null,
            location: "Dhaka",
            price: 1000,
            totalSeats: 50,
            availableSeats: 10,
            organizerId: ORGANIZER_ID,
        }));

        stubMethod(prisma.coupon, "findFirst", async () => ({
            id: COUPON_ID,
            code: "SAVE200",
            discount: 200,
            eventId: EVENT_ID,
        }));

        // Simulate standalone MongoDB P2031 error on $transaction to verify fallback
        stubMethod(prisma, "$transaction", async () => {
            const err = new Error("Transactions are not supported on standalone MongoDB") as Error & {
                code?: string;
            };
            err.code = "P2031";
            throw err;
        });

        let decrementedQty = 0;
        stubMethod(
            prisma.event,
            "updateMany",
            async (args: { data: { availableSeats: { decrement: number } } }) => {
                decrementedQty = args.data.availableSeats.decrement;
                return { count: 1 };
            }
        );

        let createdBookingData: Record<string, unknown> | undefined;
        stubMethod(prisma.booking, "create", async (args: { data: Record<string, unknown> }) => {
            createdBookingData = args.data;
            return {
                id: BOOKING_ID,
                ...args.data,
                event: { id: EVENT_ID, name: "Node Summit" },
                coupon: { id: COUPON_ID, code: "SAVE200", discount: 200 },
            };
        });

        const attendeeToken = signTestToken(ATTENDEE_ID, "ATTENDEE", "attendee@example.com");
        const res = await requestJson("/api/bookings", {
            method: "POST",
            token: attendeeToken,
            body: {
                eventId: EVENT_ID,
                quantity: 2,
                couponCode: "SAVE200",
            },
        });

        assert.equal(res.status, 201);
        assert.equal(res.body.success, true);
        assert.equal(decrementedQty, 2);
        assert.equal(createdBookingData?.totalPrice, 1800);
        assert.equal(createdBookingData?.status, "confirmed");
    });

    it("POST /api/bookings rejects past events with 400", async () => {
        stubMethod(prisma.user, "findUnique", async () => ({
            id: ATTENDEE_ID,
            role: "ATTENDEE",
            email: "attendee@example.com",
            firstName: "Alice",
            status: "active",
        }));

        const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
        stubMethod(prisma.event, "findUnique", async () => ({
            id: EVENT_ID,
            name: "Past Event",
            status: "active",
            startTime: pastDate,
            endTime: pastDate,
            price: 500,
            totalSeats: 20,
            availableSeats: 20,
            organizerId: ORGANIZER_ID,
        }));

        const attendeeToken = signTestToken(ATTENDEE_ID, "ATTENDEE", "attendee@example.com");
        const res = await requestJson("/api/bookings", {
            method: "POST",
            token: attendeeToken,
            body: {
                eventId: EVENT_ID,
                quantity: 1,
            },
        });

        assert.equal(res.status, 400);
        assert.equal(res.body.success, false);
    });

    it("PATCH /api/bookings/:id/cancel restores seats for confirmed bookings", async () => {
        stubMethod(prisma.user, "findUnique", async () => ({
            id: ATTENDEE_ID,
            role: "ATTENDEE",
            email: "attendee@example.com",
            status: "active",
        }));

        stubMethod(prisma.booking, "findUnique", async (args: { include?: unknown }) => {
            if (args.include) {
                return {
                    id: BOOKING_ID,
                    userId: ATTENDEE_ID,
                    eventId: EVENT_ID,
                    quantity: 2,
                    totalPrice: 1800,
                    status: "confirmed",
                    event: {
                        id: EVENT_ID,
                        name: "Node Summit",
                        organizerId: ORGANIZER_ID,
                    },
                    user: {
                        id: ATTENDEE_ID,
                        email: "attendee@example.com",
                        firstName: "Alice",
                    },
                };
            }
            return { id: BOOKING_ID, status: "cancelled" };
        });

        stubMethod(prisma, "$transaction", async (fn: (tx: typeof prisma) => Promise<unknown>) =>
            fn(prisma)
        );
        stubMethod(prisma.booking, "updateMany", async () => ({ count: 1 }));

        let restoredQty = 0;
        stubMethod(
            prisma.event,
            "update",
            async (args: { data: { availableSeats: { increment: number } } }) => {
                restoredQty = args.data.availableSeats.increment;
                return { id: EVENT_ID };
            }
        );

        const attendeeToken = signTestToken(ATTENDEE_ID, "ATTENDEE", "attendee@example.com");
        const res = await requestJson(`/api/bookings/${BOOKING_ID}/cancel`, {
            method: "PATCH",
            token: attendeeToken,
        });

        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);
        assert.equal(restoredQty, 2);
    });

    it("POST /api/coupons and POST /api/guests reject non-owning ORGANIZER with 403", async () => {
        stubMethod(prisma.user, "findUnique", async () => ({
            id: OTHER_ORGANIZER_ID,
            role: "ORGANIZER",
            email: "other@example.com",
            status: "active",
        }));

        stubMethod(prisma.event, "findUnique", async () => ({
            id: EVENT_ID,
            organizerId: ORGANIZER_ID,
        }));

        const otherOrgToken = signTestToken(OTHER_ORGANIZER_ID, "ORGANIZER", "other@example.com");

        const couponRes = await requestJson("/api/coupons", {
            method: "POST",
            token: otherOrgToken,
            body: {
                code: "HACK50",
                discount: 50,
                eventId: EVENT_ID,
            },
        });
        assert.equal(couponRes.status, 403);
        assert.equal(couponRes.body.success, false);

        const guestRes = await requestJson("/api/guests", {
            method: "POST",
            token: otherOrgToken,
            body: {
                name: "Jane Doe",
                designation: "CTO",
                company: "Acme",
                shortDescription: "Keynote speaker",
                eventId: EVENT_ID,
            },
        });
        assert.equal(guestRes.status, 403);
        assert.equal(guestRes.body.success, false);
    });

    it("GET and PUT /api/users/me return and update profile", async () => {
        stubMethod(prisma.user, "findUnique", async () => ({
            id: ATTENDEE_ID,
            firstName: "Alice",
            lastName: "Attendee",
            email: "attendee@example.com",
            phone: "+8801711000001",
            designation: "Engineer",
            status: "active",
            emailVerification: false,
            role: "ATTENDEE",
        }));

        stubMethod(prisma.user, "update", async (args: { data: Record<string, unknown> }) => ({
            id: ATTENDEE_ID,
            firstName: "Alice",
            lastName: "Attendee",
            email: "attendee@example.com",
            phone: "+8801711000001",
            designation: args.data.designation ?? "Engineer",
            status: "active",
            emailVerification: false,
            role: "ATTENDEE",
        }));

        const attendeeToken = signTestToken(ATTENDEE_ID, "ATTENDEE", "attendee@example.com");

        const getRes = await requestJson("/api/users/me", { token: attendeeToken });
        assert.equal(getRes.status, 200);
        assert.equal(getRes.body.success, true);

        const putRes = await requestJson("/api/users/me", {
            method: "PUT",
            token: attendeeToken,
            body: { designation: "Senior Engineer" },
        });
        assert.equal(putRes.status, 200);
        assert.equal((putRes.body.data as Record<string, unknown>).designation, "Senior Engineer");
    });

    it("Postman collection and environment JSON files are valid and structured", async () => {
        const fs = await import("node:fs");
        const path = await import("node:path");

        const collectionRaw = fs.readFileSync(
            path.resolve("postman/Event-Ticket-Booking-API.postman_collection.json"),
            "utf8"
        );
        const envRaw = fs.readFileSync(
            path.resolve("postman/Event-Ticket-Booking-Local.postman_environment.json"),
            "utf8"
        );

        const collection = JSON.parse(collectionRaw) as {
            info: { schema: string };
            item: Array<{ name: string; item: unknown[] }>;
        };
        const environment = JSON.parse(envRaw) as {
            values: Array<{ key: string }>;
        };

        assert.ok(collection.info.schema.includes("collection/v2.1.0"));
        assert.equal(collection.item.length, 8);
        const envKeys = environment.values.map((v) => v.key);
        for (const requiredKey of [
            "baseUrl",
            "organizerToken",
            "attendeeToken",
            "eventId",
            "bookingId",
            "couponId",
            "guestId",
            "paymentId",
        ]) {
            assert.ok(envKeys.includes(requiredKey), `Missing env key: ${requiredKey}`);
        }
    });
});
