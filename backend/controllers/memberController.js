
import mongoose from "mongoose";
import User from "../models/User.js";
import Gym from "../models/Gym.js";

const ALLOWED_TRAINING_TYPES = [
  "Weight Training",
  "Cardio",
  "Weight Training + Cardio + Steam",
  "Zumba",
  "Yoga",
  "Steam",
  "Personal Training",
  "Functional Training",
  "Cross Training",
  "Others"
];

const parseDateOnly = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
};

const addMonths = (date, months) => {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();

  const targetMonth = new Date(
    Date.UTC(year, month + months, 1)
  );

  const targetYear = targetMonth.getUTCFullYear();
  const targetMonthIndex = targetMonth.getUTCMonth();

  const lastDay = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0)
  ).getUTCDate();

  return new Date(
    Date.UTC(targetYear, targetMonthIndex, Math.min(day, lastDay))
  );
};

const validateMembership = (startDateValue, tenureValue) => {
  const startDate = parseDateOnly(startDateValue);
  const tenure = Number(tenureValue);

  if (!startDate) {
    return { error: "Please provide a valid membership start date." };
  }

  if (!Number.isInteger(tenure) || tenure < 1 || tenure > 120) {
    return { error: "Membership tenure must be between 1 and 120 months." };
  }

  return {
    startDate,
    tenure,
    endDate: addMonths(startDate, tenure)
  };
};

const validateTraining = (trainingTypes, customTrainingType) => {
  if (
    !Array.isArray(trainingTypes) ||
    trainingTypes.length === 0
  ) {
    return "Please select at least one training type.";
  }

  const validTypes = trainingTypes.every((type) =>
    ALLOWED_TRAINING_TYPES.includes(type)
  );

  if (!validTypes) {
    return "Invalid training type selected.";
  }

  if (
    trainingTypes.includes("Others") &&
    !String(customTrainingType || "").trim()
  ) {
    return "Please specify the other training type.";
  }

  return null;
};

const getMembershipStatus = (endDate) => {
  if (!endDate) return "Unknown";

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const expiry = new Date(endDate);
  expiry.setUTCHours(0, 0, 0, 0);

  return expiry >= today ? "Active" : "Expired";
};

// ADD MEMBER
export const addMember = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      trainingTypes,
      customTrainingType,
      membershipStartDate,
      membershipTenureMonths
    } = req.body;

    if (!req.user.gymId) {
      return res.status(403).json({
        message: "Gym account not found."
      });
    }

    if (!name?.trim() || !email?.trim() || !phone?.trim()) {
      return res.status(400).json({
        message: "Name, email and contact number are required."
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const trainingError = validateTraining(
      trainingTypes,
      customTrainingType
    );

    if (trainingError) {
      return res.status(400).json({ message: trainingError });
    }

    const membership = validateMembership(
      membershipStartDate,
      membershipTenureMonths
    );

    if (membership.error) {
      return res.status(400).json({
        message: membership.error
      });
    }

    const gym = await Gym.findById(req.user.gymId);

    if (!gym || gym.status !== "active") {
      return res.status(403).json({
        message: "Your gym account is unavailable."
      });
    }

    const existingMember = await User.findOne({
      email: normalizedEmail
    });

    if (existingMember) {
      return res.status(409).json({
        message: "This email is already registered."
      });
    }

    const member = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      role: "member",
      gymId: req.user.gymId,
      status: "active",
      trainingTypes,
      customTrainingType: trainingTypes.includes("Others")
        ? customTrainingType.trim()
        : "",
      membershipStartDate: membership.startDate,
      membershipTenureMonths: membership.tenure,
      membershipEndDate: membership.endDate
    });

    return res.status(201).json({
      message: "Member added successfully.",
      member: {
        ...member.toObject(),
        membershipStatus: getMembershipStatus(member.membershipEndDate)
      }
    });
  } catch (error) {
    console.error("Add member error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This email is already registered."
      });
    }

    return res.status(500).json({
      message: "Unable to add member."
    });
  }
};

// GET MEMBERS
export const getMembers = async (req, res) => {
  try {
    const { search = "" } = req.query;

    const filter = {
      gymId: req.user.gymId,
      role: "member"
    };

    if (search.trim()) {
      const safeSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
        { phone: { $regex: safeSearch, $options: "i" } }
      ];
    }

    const members = await User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 })
      .lean();

    const result = members.map((member) => ({
      ...member,
      membershipStatus: getMembershipStatus(member.membershipEndDate)
    }));

    return res.json({
      members: result,
      total: result.length
    });
  } catch (error) {
    console.error("Get members error:", error);

    return res.status(500).json({
      message: "Unable to fetch members."
    });
  }
};

// UPDATE MEMBER
export const updateMember = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid member ID." });
    }

    const member = await User.findOne({
      _id: id,
      gymId: req.user.gymId,
      role: "member"
    });

    if (!member) {
      return res.status(404).json({
        message: "Member not found."
      });
    }

    const {
      name,
      email,
      phone,
      trainingTypes,
      customTrainingType,
      membershipStartDate,
      membershipTenureMonths
    } = req.body;

    if (!name?.trim() || !email?.trim() || !phone?.trim()) {
      return res.status(400).json({
        message: "Name, email and contact number are required."
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const duplicate = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: member._id }
    });

    if (duplicate) {
      return res.status(409).json({
        message: "This email is already registered."
      });
    }

    const trainingError = validateTraining(
      trainingTypes,
      customTrainingType
    );

    if (trainingError) {
      return res.status(400).json({ message: trainingError });
    }

    const membership = validateMembership(
      membershipStartDate,
      membershipTenureMonths
    );

    if (membership.error) {
      return res.status(400).json({
        message: membership.error
      });
    }

    member.name = name.trim();
    member.email = normalizedEmail;
    member.phone = phone.trim();
    member.trainingTypes = trainingTypes;
    member.customTrainingType = trainingTypes.includes("Others")
      ? customTrainingType.trim()
      : "";
    member.membershipStartDate = membership.startDate;
    member.membershipTenureMonths = membership.tenure;
    member.membershipEndDate = membership.endDate;

    await member.save();

    return res.json({
      message: "Member updated successfully.",
      member: {
        ...member.toObject(),
        membershipStatus: getMembershipStatus(member.membershipEndDate)
      }
    });
  } catch (error) {
    console.error("Update member error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This email is already registered."
      });
    }

    return res.status(500).json({
      message: "Unable to update member."
    });
  }
};

// RENEW MEMBERSHIP
export const renewMembership = async (req, res) => {
  try {
    const { id } = req.params;
    const { membershipStartDate, membershipTenureMonths } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid member ID." });
    }

    const member = await User.findOne({
      _id: id,
      gymId: req.user.gymId,
      role: "member"
    });

    if (!member) {
      return res.status(404).json({
        message: "Member not found."
      });
    }

    const membership = validateMembership(
      membershipStartDate,
      membershipTenureMonths
    );

    if (membership.error) {
      return res.status(400).json({
        message: membership.error
      });
    }

    member.membershipStartDate = membership.startDate;
    member.membershipTenureMonths = membership.tenure;
    member.membershipEndDate = membership.endDate;
    member.status = "active";

    await member.save();

    return res.json({
      message: "Membership renewed successfully.",
      member: {
        ...member.toObject(),
        membershipStatus: getMembershipStatus(member.membershipEndDate)
      }
    });
  } catch (error) {
    console.error("Renew membership error:", error);

    return res.status(500).json({
      message: "Unable to renew membership."
    });
  }
};
