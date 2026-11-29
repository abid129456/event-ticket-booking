import { Router } from "express";
import { verifyAuth } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import { me, putMe } from "../modules/auth.controller.js";
import { updateProfileSchema } from "../validations/auth.validation.js";

const router = Router();

router.get("/me", verifyAuth, me);
router.put("/me", verifyAuth, validateRequest({ body: updateProfileSchema }), putMe);
router.patch("/me", verifyAuth, validateRequest({ body: updateProfileSchema }), putMe);

export default router;
