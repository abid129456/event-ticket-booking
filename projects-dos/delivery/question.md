# Open Questions & Decisions (Resolved)

All initial specification questions have been answered and locked in below.

1. **User Roles (`ORGANIZER` / `ATTENDEE` vs `user` / `admin`):**
   - **Decision:** Use `ORGANIZER` and `ATTENDEE` in `UserRole` (`ATTENDEE` as default, and allow selecting the role during registration). Update existing role references and any existing DB records to align with the new roles.

2. **Route Path Conventions (RESTful Spec vs Existing Custom Paths):**
   - **Decision:** Implement the RESTful API routes required by the assignment specification, while keeping existing custom routes as aliases where helpful for backward compatibility.

3. **Event Schema Fields & Seat Inventory Model:**
   - **Decision:** Add `organizerId`, `totalSeats`, and `availableSeats` to the `Event` model. When an event is created, `availableSeats` must equal `totalSeats`.

4. **Booking, Payment & Coupon Workflow Integration:**
   - **Decision:**
     - During booking, validate seat availability, event date, and `totalPrice`.
     - When a booking is confirmed, decrement seats; when cancelled, restore seats.
     - Restrict `Coupon` and `Guest` management to the owning `ORGANIZER` of the relevant event.

5. **Resend Email Configuration & Triggers:**
   - **Decision:** Use Resend for registration, booking confirmation, and cancellation emails. Handle email errors safely (`try/catch` / non-blocking) so a Resend failure never fails the main API request.

6. **MongoDB Transactions / Replica Set Support:**
   - **Decision:** Use Prisma transactions and conditional database updates to prevent seat overbooking, with safe handling/fallback so it also works reliably on standalone MongoDB setups.
