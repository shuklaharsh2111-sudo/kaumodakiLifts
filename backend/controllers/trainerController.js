
import mongoose from "mongoose";
import Trainer from "../models/Trainer.js";
import Gym from "../models/Gym.js";

const SPECIALITY_OPTIONS = [
  "Weight Training",
  "Cardio",
  "Yoga",
  "Zumba",
  "Personal Training",
  "Functional Training",
  "Cross Training",
  "Strength Training",
  "Nutrition & Fitness",
  "Others"
];

const validateTrainer = (body) => {
  const {
    name,
    email,
    phone,
    specialities,
    customSpeciality,
    monthlySalary,
    joiningDate
  } = body;

  if (!name?.trim() || !email?.trim() || !phone?.trim()) {
    return "Name, email and contact are required.";
  }

  if (
    !Array.isArray(specialities) ||
    specialities.length === 0 ||
    !specialities.every((item) => SPECIALITY_OPTIONS.includes(item))
  ) {
    return "Please select valid trainer specialities.";
  }

  if (
    specialities.includes("Others") &&
    !customSpeciality?.trim()
  ) {
    return "Please specify the other speciality.";
  }

  const salary = Number(monthlySalary);

  if (!Number.isFinite(salary) || salary < 0 || salary > 100000000) {
    return "Please enter a valid monthly salary.";
  }

  if (
    typeof joiningDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate)
  ) {
    return "Please provide a valid joining date.";
  }

  const [year, month, day] = joiningDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "Please provide a valid joining date.";
  }

  return null;
};

const getPayload = (body) => ({
  name: body.name.trim(),
  email: body.email.toLowerCase().trim(),
  phone: body.phone.trim(),
  specialities: body.specialities,
  customSpeciality: body.specialities.includes("Others")
    ? body.customSpeciality.trim()
    : "",
  monthlySalary: Number(body.monthlySalary),
  joiningDate: new Date(`${body.joiningDate}T00:00:00.000Z`)
});

// ADD TRAINER
export const addTrainer = async (req, res) => {
  try {
    const validationError = validateTrainer(req.body);

    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const gym = await Gym.findOne({
      _id: req.user.gymId,
      status: "active"
    });

    if (!gym) {
      return res.status(403).json({
        message: "Your gym account is unavailable."
      });
    }

    const payload = getPayload(req.body);

    const trainer = await Trainer.create({
      ...payload,
      gymId: req.user.gymId
    });

    return res.status(201).json({
      message: "Trainer added successfully.",
      trainer
    });
  } catch (error) {
    console.error("Add trainer error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This email is already registered as a trainer in your gym."
      });
    }

    return res.status(500).json({
      message: "Unable to add trainer."
    });
  }
};

// GET TRAINERS
export const getTrainers = async (req, res) => {
  try {
    const { search = "", status = "" } = req.query;

    const filter = {
      gymId: req.user.gymId
    };

    if (["active", "inactive"].includes(status)) {
      filter.status = status;
    }

    if (search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
        { phone: { $regex: escaped, $options: "i" } },
        { specialities: { $regex: escaped, $options: "i" } },
        { customSpeciality: { $regex: escaped, $options: "i" } }
      ];
    }

    const trainers = await Trainer.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      trainers,
      total: trainers.length,
      active: trainers.filter((item) => item.status === "active").length,
      inactive: trainers.filter((item) => item.status === "inactive").length
    });
  } catch (error) {
    console.error("Get trainers error:", error);

    return res.status(500).json({
      message: "Unable to fetch trainers."
    });
  }
};

// UPDATE TRAINER DETAILS
export const updateTrainer = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid trainer ID." });
    }

    const validationError = validateTrainer(req.body);

    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const trainer = await Trainer.findOne({
      _id: id,
      gymId: req.user.gymId
    });

    if (!trainer) {
      return res.status(404).json({ message: "Trainer not found." });
    }

    const duplicate = await Trainer.findOne({
      gymId: req.user.gymId,
      email: req.body.email.toLowerCase().trim(),
      _id: { $ne: id }
    });

    if (duplicate) {
      return res.status(409).json({
        message: "Another trainer already uses this email."
      });
    }

    Object.assign(trainer, getPayload(req.body));

    await trainer.save();

    return res.json({
      message: "Trainer updated successfully.",
      trainer
    });
  } catch (error) {
    console.error("Update trainer error:", error);

    return res.status(500).json({
      message: "Unable to update trainer."
    });
  }
};

// CHANGE TRAINER STATUS
export const updateTrainerStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid trainer ID." });
    }

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        message: "Invalid trainer status."
      });
    }

    const trainer = await Trainer.findOneAndUpdate(
      {
        _id: id,
        gymId: req.user.gymId
      },
      { $set: { status } },
      { new: true, runValidators: true }
    );

    if (!trainer) {
      return res.status(404).json({
        message: "Trainer not found."
      });
    }

    return res.json({
      message: "Trainer status updated successfully.",
      trainer
    });
  } catch (error) {
    console.error("Trainer status error:", error);

    return res.status(500).json({
      message: "Unable to update trainer status."
    });
  }
};
