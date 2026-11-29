import { Router } from "express";
import { verifyAuth } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import { login, me, putMe, register } from "../modules/auth.controller.js";
import {
    loginSchema,
    registerSchema,
    updateProfileSchema,
} from "../validations/auth.validation.js";

const router = Router();

router.post("/register", validateRequest({ body: registerSchema }), register);
router.post("/login", validateRequest({ body: loginSchema }), login);
router.get("/me", verifyAuth, me);
router.put("/me", verifyAuth, validateRequest({ body: updateProfileSchema }), putMe);
router.patch("/me", verifyAuth, validateRequest({ body: updateProfileSchema }), putMe);

export default router;
