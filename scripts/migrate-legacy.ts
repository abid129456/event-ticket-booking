import { prisma } from "../src/config/prisma.js";

async function main() {
    const userRes = (await prisma.$runCommandRaw({
        update: "User",
        updates: [
            { q: { role: "user" }, u: { $set: { role: "ATTENDEE" } }, multi: true },
            { q: { role: "admin" }, u: { $set: { role: "ORGANIZER" } }, multi: true },
        ],
    })) as { nModified?: number; n?: number };

    const eventSeatsRes = (await prisma.$runCommandRaw({
        update: "Event",
        updates: [
            {
                q: {
                    $or: [
                        { totalSeats: { $exists: false } },
                        { availableSeats: { $exists: false } },
                    ],
                },
                u: [
                    {
                        $set: {
                            totalSeats: { $ifNull: ["$totalSeats", { $ifNull: ["$seat", 0] }] },
                            availableSeats: { $ifNull: ["$availableSeats", { $ifNull: ["$seat", 0] }] },
                        },
                    },
                ],
                multi: true,
            },
        ],
    })) as { nModified?: number; n?: number };

    const missingOrganizerCount = (await prisma.$runCommandRaw({
        count: "Event",
        query: { organizerId: { $exists: false } },
    })) as { n?: number };

    let assignedOrganizerCount = 0;
    if ((missingOrganizerCount.n ?? 0) > 0) {
        const organizer = await prisma.user.findFirst({
            where: { role: "ORGANIZER" },
            select: { id: true },
        });

        if (organizer) {
            const assignRes = (await prisma.$runCommandRaw({
                update: "Event",
                updates: [
                    {
                        q: { organizerId: { $exists: false } },
                        u: { $set: { organizerId: { $oid: organizer.id } } },
                        multi: true,
                    },
                ],
            })) as { nModified?: number };
            assignedOrganizerCount = assignRes.nModified ?? 0;
        }
    }

    const bookingBackfillRes = (await prisma.$runCommandRaw({
        update: "Booking",
        updates: [
            {
                q: {
                    $or: [
                        { quantity: { $exists: false } },
                        { totalPrice: { $exists: false } },
                    ],
                },
                u: [
                    {
                        $set: {
                            quantity: { $ifNull: ["$quantity", 1] },
                            totalPrice: { $ifNull: ["$totalPrice", 0] },
                        },
                    },
                ],
                multi: true,
            },
        ],
    })) as { nModified?: number; n?: number };

    console.log("Migration summary:", {
        usersMigrated: userRes.nModified ?? 0,
        eventsSeatsBackfilled: eventSeatsRes.nModified ?? 0,
        eventsMissingOrganizerBefore: missingOrganizerCount.n ?? 0,
        eventsAssignedOrganizer: assignedOrganizerCount,
        bookingsBackfilled: bookingBackfillRes.nModified ?? 0,
    });
}

main()
    .catch((err) => {
        console.error("Migration error:", err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
