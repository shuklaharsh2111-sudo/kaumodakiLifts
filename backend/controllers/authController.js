
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Gym from "../models/Gym.js";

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

export const registerGym = async (req, res) => {
  try {
    const { gymName, ownerName, email, phone, password } = req.body;
    if (!gymName || !ownerName || !email || !phone || !password) return res.status(400).json({ message: "All fields are required" });
    if (password.length < 8) return res.status(400).json({ message: "Password must be at least 8 characters" });
    if (await User.findOne({ email: email.toLowerCase().trim() })) return res.status(409).json({ message: "Email already registered" });

    const user = await User.create({
      name: ownerName,
      email: email.toLowerCase().trim(),
      phone,
      password: await bcrypt.hash(password, 12),
      role: "gym_owner"
    });

    try {
      const gym = await Gym.create({
        name: gymName,
        ownerId: user._id,
        email: user.email,
        phone
      });
      user.gymId = gym._id;
      await user.save();
    } catch (error) {
      await User.findByIdAndDelete(user._id);
      throw error;
    }

    createToken({ id: user._id, role: user.role, gymId: user.gymId }, res);
    res.status(201).json({ message: "Gym registered successfully", user: { id: user._id, name: user.name, email: user.email, role: user.role, gymId: user.gymId } });
  } catch (error) {
    res.status(500).json({ message: error.code === 11000 ? "Email already registered" : "Registration failed" });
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
    res.json({ message: "Login successful", user: { id: user._id, name: user.name, email: user.email, role: user.role, gymId: user.gymId } });
  } catch {
    res.status(500).json({ message: "Login failed" });
  }
};

export const logout = (req, res) => {
  res.clearCookie("token", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
  res.json({ message: "Logged out successfully" });
};

export const getMe = async (req, res) => {
  if (req.user.role === "admin") return res.json({ user: { name: "Administrator", email: process.env.ADMIN_EMAIL, role: "admin" } });

  const user = await User.findById(req.user.id).select("name email phone role gymId status");
  if (!user) return res.status(404).json({ message: "Account not found" });
  res.json({ user });
};
