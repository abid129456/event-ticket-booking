import { Router } from "express";
import { verifyAuth } from "../middleware/auth.middleware.js";
import { createGuest, deleteGuest, getGuestById, getGuests, patchUpdateGuest } from "../modules/guest.controller.js";





const router = Router();

router.post("/guest", verifyAuth, createGuest )
router.get("/allguest", getGuests )
router.get("/allguest/:id", getGuestById )
router.patch("/allguest/:id", patchUpdateGuest )
router.delete("/allguest/:id",verifyAuth, deleteGuest )


export default router;