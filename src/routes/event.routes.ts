import { Router } from "express";
import { createEvent, deleteEvent, getAllEvents, getEventById, patchEvent, putEvent } from "../modules/event.controller.js";



const router = Router();


router.post("/createEvent", createEvent)

router.get("/allEvent", getAllEvents)
router.get("/allEvent/:id", getEventById)
router.patch("/allEvent/:id", patchEvent)
router.put("/allEvent/:id", putEvent)
router.delete("/allEvent/:id", deleteEvent)

export default router;
