
import express from "express";
import {
  registerGym,
  login,
  logout,
  getMe,
  sendRegistrationOtp,
  verifyRegistrationOtp
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/send-otp", sendRegistrationOtp);
router.post("/verify-otp", verifyRegistrationOtp);
router.post("/register", registerGym);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", protect, getMe);

export default router;
