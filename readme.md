# Event & Ticket Booking REST API

A backend REST API for managing events, attendees, ticket bookings with atomic seat inventory updates, guests, discount coupons, payments, and Resend email notifications built with **Node.js**, **Express 5**, **TypeScript**, **Prisma**, **MongoDB**, and **Resend**.

---

## Tech Stack

- **Runtime & Language:** Node.js, TypeScript
- **Web Framework:** Express `^5.3.0`
- **Database & ORM:** MongoDB via Prisma (`@prisma/client` `^6.4.1`, client generated to `src/generated/prisma`)
- **Authentication & Security:** JWT (`jsonwebtoken`), password hashing (`bcrypt`), `helmet`, `cors`, `express-rate-limit`, `morgan`, and `zod` request validation
- **Email Notifications:** Resend (`resend` SDK) with non-blocking error handling

---

## Folder Structure

```text
event-Ticket-Booking/
├── prisma/
│   └── schema.prisma                     # MongoDB models (User, Event, Guest, Coupon, Booking, Payment)
├── postman/
│   ├── Event-Ticket-Booking-API.postman_collection.json
│   └── Event-Ticket-Booking-Local.postman_environment.json
├── projects-dos/
│   └── delivery/
│       ├── tasks.md                      # 5-task delivery plan & status tracker
│       ├── notes.md                      # Codebase audit, architecture & verification notes
│       └── question.md                   # Recorded specification & product decisions
├── scripts/
│   └── migrate-legacy.ts                 # Idempotent migration for legacy roles/events/bookings
├── src/
│   ├── config/
│   │   ├── env.ts                        # Environment variable loader
│   │   └── prisma.ts                     # Singleton PrismaClient instance
│   ├── generated/
│   │   └── prisma/                       # Generated Prisma Client output
│   ├── middleware/
│   │   ├── auth.middleware.ts            # verifyAuth, optionalAuth, authorizeRoles RBAC
│   │   ├── error.middleware.ts           # 404 & global error handler (Zod, Prisma, JWT, AppError)
│   │   └── validate.middleware.ts        # Zod request validation middleware
│   ├── modules/
│   │   ├── auth.controller.ts            # Register, login, profile (me, putMe)
│   │   ├── event.controller.ts           # Event CRUD, ownership checks, search/filter/sort/pagination
│   │   ├── booking.controller.ts         # Booking CRUD, my-tickets, confirm, cancel
│   │   ├── guest.controller.ts           # Event guest speakers CRUD (owner-restricted writes)
│   │   ├── coupon.controller.ts          # Event discount coupons CRUD (owner-restricted writes)
│   │   └── payment.controller.ts         # Payment creation, listing, organizer status approval
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── booking.routes.ts
│   │   ├── coupon.routes.ts
│   │   ├── event.routes.ts
│   │   ├── guest.routes.ts
│   │   ├── payment.routes.ts
│   │   └── user.routes.ts
│   ├── services/
│   │   ├── bookingInventory.service.ts   # Atomic seat reservation/restoration & booking price checks
│   │   └── email.service.ts              # Non-blocking Resend email notifications
│   ├── utils/
│   │   ├── AppError.ts                   # Operational error class
│   │   ├── dbTransaction.ts              # Prisma $transaction with standalone MongoDB fallback
│   │   ├── ownership.ts                  # Event organizer ownership helper
│   │   ├── params.ts                     # Express 5 route parameter extractor
│   │   └── response.ts                   # Standardized { success, message, data, meta } responder
│   ├── validations/
│   │   ├── auth.validation.ts
│   │   ├── booking.validation.ts
│   │   ├── common.validation.ts
│   │   ├── event.validation.ts
│   │   └── extra.validation.ts
│   ├── app.ts                            # Express app setup, security middleware, routes, error handlers
│   └── server.ts                         # DB connection bootstrap & graceful shutdown
├── tests/
│   └── api.test.ts                       # Automated API test suite (node:test + tsx)
├── .env.example                          # Environment variable template (do not commit real .env)
├── package.json
├── tsconfig.json
└── readme.md
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in your values (never commit `.env` or expose real secrets):

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | HTTP port for Express server (defaults to `5000`) |
| `NODE_ENV` | No | Environment mode (`development`, `production`, or `test`) |
| `DATABASE_URL` | Yes | MongoDB connection string for Prisma |
| `JWT_SECRET` | Yes | Secret key used to sign and verify JWT access tokens |
| `JWT_EXPIRES` | No | JWT expiration duration (defaults to `7d`) |
| `RESEND_API_KEY` | Recommended | Resend API key for transactional emails (emails log a warning and skip safely if unset) |
| `EMAIL_FROM` | Recommended | Verified sender email address used by Resend |
| `CORS_ORIGIN` | Optional | Comma-separated allowed CORS origins (defaults to `*`) |

---

## Setup & Run Commands

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Update `.env` with your MongoDB `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES`, and Resend credentials.

3. **Generate Prisma Client & sync schema:**
   ```bash
   npx prisma generate
   npx prisma db push
   ```
   *(If upgrading an existing database with legacy `user`/`admin` roles, run `npx tsx scripts/migrate-legacy.ts`.)*

4. **Run in development mode:**
   ```bash
   npm run dev
   ```

5. **Type-check, test, build & run production server:**
   ```bash
   npm run typecheck
   npm test
   npm run build
   npm start
   ```

> **Note:** On Windows PowerShell, if `npm.ps1` / `npx.ps1` is blocked by execution policy, use `npm.cmd ...` or `.\node_modules\.bin\prisma.cmd ...`.

---

## API Endpoints Summary

All endpoints return standardized `{ success, message, data?, meta?, errors? }` JSON responses.

### Health
- `GET /health` — Server health check

### Auth & User Profile (`/api/auth`, `/api/users`)
- `POST /api/auth/register` — Register a user (`role`: `ATTENDEE` default or `ORGANIZER`) and send welcome email
- `POST /api/auth/login` — Authenticate user and return `{ user, token }`
- `GET /api/users/me` *(alias: `GET /api/auth/me`)* — Get authenticated user profile (`verifyAuth`)
- `PUT /api/users/me` & `PATCH /api/users/me` *(aliases: `/api/auth/me`)* — Update profile (`verifyAuth`, hashes password if changed)

### Events (`/api/events`)
- `POST /api/events` *(alias: `/createEvent`)* — Create event (`verifyAuth`, `ORGANIZER`; sets `availableSeats = totalSeats`)
- `GET /api/events` *(alias: `/allEvent`)* — Public discovery with `search`, `location`, `status`, `minPrice`, `maxPrice`, `startDate`, `endDate`, `availableOnly`, `sortBy`, `sortOrder`, `page`, `limit`, and `meta`
- `GET /api/events/my-events` — List events owned by the authenticated `ORGANIZER` (including drafts)
- `GET /api/events/:id` *(alias: `/allEvent/:id`)* — Get event details by ID
- `PATCH /api/events/:id` & `PUT /api/events/:id` *(aliases: `/allEvent/:id`)* — Update event (`ORGANIZER` + ownership check)
- `DELETE /api/events/:id` *(alias: `/allEvent/:id`)* — Delete event (`ORGANIZER` + ownership check)

### Bookings (`/api/bookings`)
- `POST /api/bookings` *(alias: `/booking`)* — Book tickets (`verifyAuth`); validates active event, event date, `availableSeats >= quantity` (supports `quantity` or `seatsBooked` alias), optional coupon, and `totalPrice`; atomically decrements seats when `confirmed` and sends confirmation email
- `GET /api/bookings` *(alias: `/allBooking`)* — List bookings (`verifyAuth`; `ORGANIZER` sees bookings for owned events, `ATTENDEE` sees own bookings) with pagination `meta`
- `GET /api/bookings/my-tickets` — List authenticated user's bookings (`verifyAuth`)
- `GET /api/bookings/:id` *(alias: `/allBooking/:id`)* — Get booking by ID (booking owner or event organizer)
- `PATCH /api/bookings/:id/confirm` — Confirm a pending booking (`verifyAuth`), decrement seats atomically, and send confirmation email
- `PATCH /api/bookings/:id/cancel` — Cancel booking (`verifyAuth`), restore seats if confirmed, and send cancellation email

### Guests (`/api/guests`) — *Event Owner Managed*
- `POST /api/guests` *(alias: `/guest`)* — Add event guest (`ORGANIZER` + event ownership check)
- `GET /api/guests` *(alias: `/allguest`)* — List guests (optional `?eventId=`)
- `GET /api/guests/:id` *(alias: `/allguest/:id`)* — Get guest by ID
- `PATCH /api/guests/:id` *(alias: `/allguest/:id`)* — Update guest (`ORGANIZER` + event ownership check)
- `DELETE /api/guests/:id` *(alias: `/allguest/:id`)* — Delete guest (`ORGANIZER` + event ownership check)

### Coupons (`/api/coupons`) — *Event Owner Managed*
- `POST /api/coupons` *(alias: `/coupon`)* — Create event coupon (`ORGANIZER` + event ownership check)
- `GET /api/coupons` *(alias: `/allcoupon`)* — List coupons (optional `?eventId=`)
- `GET /api/coupons/:id` *(alias: `/allcoupon/:id`)* — Get coupon by ID
- `PATCH /api/coupons/:id` *(alias: `/allcoupon/:id`)* — Update coupon (`ORGANIZER` + event ownership check)
- `DELETE /api/coupons/:id` *(alias: `/allcoupon/:id`)* — Delete coupon (`ORGANIZER` + event ownership check)

### Payments (`/api/payments`)
- `POST /api/payments` — Create payment record for owned booking (`verifyAuth`)
- `GET /api/payments/my-payments` — List authenticated user's payments (`verifyAuth`)
- `GET /api/payments/:id` — Get payment by ID (payer or event organizer)
- `PATCH /api/payments/:id` — Approve (`paid`) or reject (`rejected`) payment (`ORGANIZER` + event ownership check; `paid` confirms pending booking & decrements seats)

---

## Postman Collection & Environment (`postman/`)

Ready-to-use Postman assets are included under `postman/`:
- [Event-Ticket-Booking-API.postman_collection.json](file:///c:/bdcalling/event-Ticket-Booking/postman/Event-Ticket-Booking-API.postman_collection.json)
- [Event-Ticket-Booking-Local.postman_environment.json](file:///c:/bdcalling/event-Ticket-Booking/postman/Event-Ticket-Booking-Local.postman_environment.json)

### How to Import & Run in Postman
1. Start the local server with `npm run dev` (listens on `http://localhost:5000` by default).
2. Open Postman and click **Import** -> select both files from `postman/`.
3. Select the **Event Ticket Booking - Local** environment in the top-right environment selector (ensure `baseUrl` is `http://localhost:5000`).
4. Run requests in order:
   - **1. Auth & User Profile:** Register `ORGANIZER` & `ATTENDEE`, then run **Login Organizer** and **Login Attendee** (test scripts automatically store `organizerToken` and `attendeeToken`).
   - **2. Events:** Run **Create Event** (auto-saves `eventId`), then test public discovery (`GET /api/events`), update, or organizer listing.
   - **4. Guests / 5. Coupons:** Optionally add guests or coupons (auto-saves `guestId` / `couponId`) for `{{eventId}}`.
   - **3. Bookings & Tickets / 6. Payments:** Create a booking (auto-saves `bookingId`), view `/api/bookings/my-tickets`, test payment creation/approval (`paymentId`), or cancel the booking to verify seat restoration.
   - **7. Legacy Backward-Compatible Routes:** Verify all preserved legacy endpoints.

---

## Delivery Workflow (`projects-dos/delivery/`)

- [tasks.md](file:///c:/bdcalling/event-Ticket-Booking/projects-dos/delivery/tasks.md) — 5-task implementation and verification tracker
- [notes.md](file:///c:/bdcalling/event-Ticket-Booking/projects-dos/delivery/notes.md) — Architectural findings, migration results, and verification notes
- [question.md](file:///c:/bdcalling/event-Ticket-Booking/projects-dos/delivery/question.md) — Recorded product & specification decisions
