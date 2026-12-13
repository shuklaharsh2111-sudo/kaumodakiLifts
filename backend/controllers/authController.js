
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import User from "../models/User.js";
import Gym from "../models/Gym.js";
import OtpVerification from "../models/OtpVerification.js";
import sendEmail from "../utils/sendEmail.js";

const createToken = (payload, res) => {
  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/"
  });
};

const hashValue = (value, salt = "") => crypto.createHash("sha256").update(`${salt}:${value}`).digest("hex");

const safeCompare = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
};

export const sendRegistrationOtp = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ message: "Email is required." });

    if (await User.findOne({ email })) {
      return res.status(409).json({ message: "Email already registered." });
    }

    const now = new Date();
    let record = await OtpVerification.findOne({ email });

    if (record && now - record.lastSentAt < 60000) {
      return res.status(429).json({ message: "Please wait before requesting another OTP." });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const salt = crypto.randomBytes(16).toString("hex");

    if (!record) {
      record = new OtpVerification({ email });
    }

    record.otpHash = hashValue(otp, salt);
    record.salt = salt;
    record.attempts = 0;
    record.lastSentAt = now;
    record.verifiedAt = null;
    record.verificationTokenHash = null;
    record.expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
    await record.save();

    try {
      await sendEmail({
        to: email,
        subject: "Your Kaumodaki Lifts verification code",
        html: `
          <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#29211f">
            <h2 style="color:#762d36">Kaumodaki Lifts</h2>
            <p>Use this code to verify your email address:</p>
            <div style="font-size:32px;font-weight:bold;letter-spacing:8px;padding:18px;background:#f5eee5;text-align:center">${otp}</div>
            <p>This code expires in 10 minutes. Do not share it with anyone.</p>
            <p>If you did not request this code, you can ignore this email.</p>
          </div>
        `
      });
    } catch (emailError) {
      await OtpVerification.deleteOne({ email });
      throw emailError;
    }

    return res.json({ message: "OTP sent successfully. Please check your email." });
  } catch (error) {
    console.error("Send Registration OTP Error:", error);
    return res.status(500).json({ message: "Unable to send OTP. Please try again." });
  }
};

export const verifyRegistrationOtp = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const otp = String(req.body.otp || "").trim();

    if (!email || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: "Enter a valid 6-digit OTP." });
    }

    const record = await OtpVerification.findOne({ email });

    if (!record) {
      return res.status(400).json({ message: "OTP not found. Please request a new OTP." });
    }

    if (record.verifiedAt) {
      return res.status(400).json({ message: "Email is already verified. Continue registration." });
    }

    if (record.expiresAt <= new Date()) {
      return res.status(400).json({ message: "OTP expired. Please request a new OTP." });
    }

    if (record.attempts >= 5) {
      return res.status(429).json({ message: "Too many incorrect attempts. Please request a new OTP." });
    }

    const submittedHash = hashValue(otp, record.salt);

    if (!safeCompare(submittedHash, record.otpHash)) {
      record.attempts += 1;
      await record.save();
      return res.status(400).json({ message: `Incorrect OTP. ${5 - record.attempts} attempts remaining.` });
    }

    const verificationToken = crypto.randomBytes(32).toString("hex");
    record.verifiedAt = new Date();
    record.verificationTokenHash = hashValue(verificationToken);
    record.expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await record.save();

    return res.json({
      message: "Email verified successfully.",
      verificationToken
    });
  } catch (error) {
    console.error("Verify Registration OTP Error:", error);
    return res.status(500).json({ message: "OTP verification failed." });
  }
};

export const registerGym = async (req, res) => {
  try {
    const { gymName, ownerName, email, phone, password, verificationToken } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!gymName || !ownerName || !normalizedEmail || !phone || !password || !verificationToken) {
      return res.status(400).json({ message: "All fields and email verification are required." });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }

    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ message: "Email already registered." });
    }

    const otpRecord = await OtpVerification.findOne({ email: normalizedEmail });

    if (!otpRecord || !otpRecord.verifiedAt || !otpRecord.verificationTokenHash || otpRecord.expiresAt <= new Date()) {
      return res.status(403).json({ message: "Please verify your email before registering." });
    }

    if (!safeCompare(hashValue(verificationToken), otpRecord.verificationTokenHash)) {
      return res.status(403).json({ message: "Email verification expired. Please verify again." });
    }

    const user = await User.create({
      name: ownerName.trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      password: await bcrypt.hash(password, 12),
      role: "gym_owner"
    });

    try {
      const gym = await Gym.create({
        name: gymName.trim(),
        ownerId: user._id,
        email: user.email,
        phone: String(phone).trim()
      });

      user.gymId = gym._id;
      await user.save();
    } catch (error) {
      await User.findByIdAndDelete(user._id);
      throw error;
    }

    await OtpVerification.deleteOne({ _id: otpRecord._id });

    createToken({ id: user._id, role: user.role, gymId: user.gymId }, res);

    return res.status(201).json({
      message: "Gym registered successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        gymId: user.gymId
      }
    });
  } catch (error) {
    console.error("Gym Registration Error:", error);
    return res.status(500).json({
      message: error.code === 11000 ? "Email already registered." : "Registration failed."
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    const identifier = email.toLowerCase().trim();

    if (identifier === process.env.ADMIN_EMAIL?.toLowerCase().trim() && password === process.env.ADMIN_PASSWORD) {
      createToken({ id: "env-admin", role: "admin" }, res);
      return res.json({ message: "Admin login successful", user: { name: "Administrator", email: identifier, role: "admin" } });
    }

    const user = await User.findOne({ email: identifier }).select("+password");
    if (!user || user.role !== "gym_owner" || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (user.status !== "active") return res.status(403).json({ message: "Your account is inactive" });

    const gym = await Gym.findById(user.gymId);
    if (!gym || gym.status !== "active") return res.status(403).json({ message: "Your gym account is unavailable" });

    createToken({ id: user._id, role: user.role, gymId: user.gymId }, res);
    return res.json({ message: "Login successful", user: { id: user._id, name: user.name, email: user.email, role: user.role, gymId: user.gymId } });
  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({ message: "Login failed" });
  }
};

export const logout = (req, res) => {
  res.clearCookie("token", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
  res.json({ message: "Logged out successfully" });
};

export const getMe = async (req, res) => {
  if (req.user.role === "admin") {
    return res.json({ user: { name: "Administrator", email: process.env.ADMIN_EMAIL, role: "admin" } });
  }

  const user = await User.findById(req.user.id).select("name email phone role gymId status");
  if (!user) return res.status(404).json({ message: "Account not found" });
  res.json({ user });
};
