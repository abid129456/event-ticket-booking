import { Router } from "express";
import { login, me, putMe, register } from "../modules/auth.controller.js";
import { verifyAuth } from "../middleware/auth.middleware.js";


const router = Router();

router.post("/register", register)
router.post("/login", login)
router.get("/me", verifyAuth, me)
router.put("/me",verifyAuth, putMe)


export default router;
