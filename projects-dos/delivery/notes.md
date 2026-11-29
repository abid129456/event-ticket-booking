# Engineering Audit & Implementation Notes

## 1. Repository & Stack Summary

- **Runtime & Language:** Node.js (`v22.12.0`), TypeScript (`^7.0.2`), Express (`^5.3.0`), `tsx` (`^4.23.15`)
- **ORM & Database:** Prisma (`@prisma/client` / `prisma` `^6.4.1`) with **MongoDB** (`cluster0.7uanodo.mongodb.net`). Prisma Client is generated to `src/generated/prisma`.
- **Installed Packages Added:** `zod` (`^4.6.7`), `resend` (`^6.41.0`), `express-rate-limit` (`^8.7.5`).
- **`package.json` Scripts:** `dev`, `build` (`tsc`), `typecheck` (`tsc --noEmit`), `start` (`node dist/server.js`), `test` (`tsx --test tests/*.test.ts`).

## 2. Schema & Legacy Data Migration (`prisma/schema.prisma`, `scripts/migrate-legacy.ts`)

- **`UserRole`:** Replaced `user` / `admin` with `ATTENDEE` (default) and `ORGANIZER`. Added `events Event[]` back-relation.
- **`Event`:** Added `organizerId` (required relation to `User`), `totalSeats` (`Int @default(0)`), and `availableSeats` (`Int @default(0)`). Creation sets `availableSeats = totalSeats` (and syncs `seat` for backward compatibility). Updating `totalSeats` adjusts `availableSeats` while rejecting reductions below already booked seats.
- **`Booking`:** Added `confirmed` to `BookingStatus` (retaining `booking` for legacy record compatibility), plus `quantity` (`Int @default(1)`), `totalPrice` (`Int @default(0)`), and optional `couponId` relation.
- **Database Sync & Migration:**
  - `.\node_modules\.bin\prisma.cmd db push` completed cleanly.
  - `.\node_modules\.bin\tsx.cmd scripts/migrate-legacy.ts` migrated:
    - `usersMigrated`: 11 (`user` -> `ATTENDEE`, `admin` -> `ORGANIZER`)
    - `eventsSeatsBackfilled`: 4
    - `eventsMissingOrganizerBefore`: 4 -> `eventsAssignedOrganizer`: 4
    - `bookingsBackfilled`: 8

## 3. Core Architecture & Security Decisions Implemented

- **Standardized Response & Error Handling (`src/utils/response.ts`, `src/utils/AppError.ts`, `src/middleware/error.middleware.ts`):**
  - All JSON responses follow `{ success, message, data?, meta?, errors? }`.
  - Global error handler maps `AppError`, Zod `ZodError`, JWT errors, and Prisma `P2002` (409), `P2023` (400), `P2025` (404).
- **Security Middleware (`src/app.ts`, `src/middleware/auth.middleware.ts`, `src/middleware/validate.middleware.ts`):**
  - `helmet()`, `cors()` (configurable via `CORS_ORIGIN`), `morgan("dev")` (disabled in `test`), `express.json({ limit: "1mb" })`.
  - Rate limiters: `apiLimiter` (200 req / 15m on `/api`) and `authLimiter` (30 req / 15m on `/api/auth`).
  - `verifyAuth`, `optionalAuth`, and `authorizeRoles(...roles)` RBAC middleware.
  - `validateRequest({ params, query, body })` using Zod v4 schemas in `src/validations/`.
- **Express 5 Param Safety (`src/utils/params.ts`):**
  - `getParamString(req, "id")` cleanly handles `string | string[]` route params across all controllers (eliminating all 20 baseline TS2322 errors).

## 4. Booking Seat Inventory & Transactions (`src/services/bookingInventory.service.ts`, `src/utils/dbTransaction.ts`)

- **Validation:** Verifies `event.status === "active"`, event date (`endTime >= now` or `startTime >= now`), `availableSeats >= quantity`, optional coupon for that `eventId`, and computes `totalPrice = Math.max(0, (event.price ?? 0) * quantity - discount)`.
- **Atomic Seat Updates + Standalone Fallback:**
  - `runWithTransactionFallback` attempts `prisma.$transaction(...)` and falls back cleanly on `P2031` / replica-set errors for standalone MongoDB setups.
  - Seat reservation uses conditional `prisma.event.updateMany({ where: { id, status: "active", availableSeats: { gte: quantity } }, data: { availableSeats: { decrement: quantity }, seat: { decrement: quantity } } })` (with rollback compensation if booking creation fails in non-transactional mode).
  - Cancellation atomically transitions booking status via `updateMany({ where: { id, status: { in: ["pending", "confirmed", "booking"] } }, data: { status: "cancelled" } })` and restores seats only when the booking was previously confirmed/seated.

## 5. Resend Integration (`src/services/email.service.ts`)

- Non-blocking, `try/catch`-wrapped Resend client (`RESEND_API_KEY`, `EMAIL_FROM`).
- Triggered on:
  1. `POST /api/auth/register` (`sendRegistrationEmail`)
  2. Booking confirmation (`POST /api/bookings`, `PATCH /api/bookings/:id/confirm`, or `PATCH /api/payments/:id` -> `"paid"`) (`sendBookingConfirmationEmail`)
  3. Booking cancellation (`PATCH /api/bookings/:id/cancel`) (`sendBookingCancellationEmail`)
- If `RESEND_API_KEY` is missing or Resend returns an error, it logs a warning/error and never fails the API request.

## 6. Verification Results

- `npm run typecheck` (`tsc --noEmit`): **Passed (0 errors)**
- `npm run build` (`tsc`): **Passed (emitted `dist/`)**
- `npm test` (`tsx --test tests/*.test.ts`): **Passed (11/11 tests)** covering health check, Zod validation, JWT auth, `ORGANIZER` vs `ATTENDEE` RBAC, event creation (`availableSeats === totalSeats`), event ownership protection, paginated discovery `meta`, booking validation (date, coupon `totalPrice`, standalone MongoDB `P2031` fallback), seat restoration on cancellation, and `Coupon`/`Guest` organizer ownership enforcement (using stubbed Prisma delegates & non-blocking Resend fallback).
