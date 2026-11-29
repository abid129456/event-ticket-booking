import { Router } from "express";
import { authorizeRoles, optionalAuth, verifyAuth } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import {
    createEvent,
    deleteEvent,
    getAllEvents,
    getEventById,
    getMyEvents,
    patchEvent,
    putEvent,
} from "../modules/event.controller.js";
import { idParamSchema } from "../validations/common.validation.js";
import {
    createEventSchema,
    listEventsQuerySchema,
    updateEventSchema,
} from "../validations/event.validation.js";

const router = Router();

// Organizer-owned listing
router.get(
    "/my-events",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    getMyEvents
);

// Legacy custom aliases (kept for backward compatibility)
router.post(
    "/createEvent",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ body: createEventSchema }),
    createEvent
);
router.get(
    "/allEvent",
    optionalAuth,
    validateRequest({ query: listEventsQuerySchema }),
    getAllEvents
);
router.get(
    "/allEvent/:id",
    optionalAuth,
    validateRequest({ params: idParamSchema }),
    getEventById
);
router.patch(
    "/allEvent/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema, body: updateEventSchema }),
    patchEvent
);
router.put(
    "/allEvent/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema, body: updateEventSchema }),
    putEvent
);
router.delete(
    "/allEvent/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema }),
    deleteEvent
);

// Standard RESTful endpoints
router.post(
    "/",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ body: createEventSchema }),
    createEvent
);
router.get(
    "/",
    optionalAuth,
    validateRequest({ query: listEventsQuerySchema }),
    getAllEvents
);
router.get(
    "/:id",
    optionalAuth,
    validateRequest({ params: idParamSchema }),
    getEventById
);
router.patch(
    "/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema, body: updateEventSchema }),
    patchEvent
);
router.put(
    "/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema, body: updateEventSchema }),
    putEvent
);
router.delete(
    "/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema }),
    deleteEvent
);

export default router;
