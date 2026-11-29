import { Router } from "express";
import { authorizeRoles, verifyAuth } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import {
    createGuest,
    deleteGuest,
    getGuestById,
    getGuests,
    patchUpdateGuest,
} from "../modules/guest.controller.js";
import { idParamSchema } from "../validations/common.validation.js";
import { createGuestSchema, updateGuestSchema } from "../validations/extra.validation.js";

const router = Router();

// Legacy custom aliases
router.post(
    "/guest",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ body: createGuestSchema }),
    createGuest
);
router.get("/allguest", getGuests);
router.get("/allguest/:id", validateRequest({ params: idParamSchema }), getGuestById);
router.patch(
    "/allguest/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema, body: updateGuestSchema }),
    patchUpdateGuest
);
router.delete(
    "/allguest/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema }),
    deleteGuest
);

// Standard RESTful endpoints
router.post(
    "/",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ body: createGuestSchema }),
    createGuest
);
router.get("/", getGuests);
router.get("/:id", validateRequest({ params: idParamSchema }), getGuestById);
router.patch(
    "/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema, body: updateGuestSchema }),
    patchUpdateGuest
);
router.delete(
    "/:id",
    verifyAuth,
    authorizeRoles("ORGANIZER"),
    validateRequest({ params: idParamSchema }),
    deleteGuest
);

export default router;
