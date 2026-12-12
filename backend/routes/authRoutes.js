
import express from "express";
import { registerGym, login, logout, getMe } from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", registerGym);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", protect, getMe);

export default router;
