import mongoose from "mongoose";
import User from "../models/User.js";
import Gym from "../models/Gym.js";
import Trainer from "../models/Trainer.js";
import Payment from "../models/Payment.js";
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
        return {
            error: "Please provide a valid membership start date."
        };
    }
    if (!Number.isInteger(tenure) || tenure < 1 || tenure > 120) {
        return {
            error: "Membership tenure must be between 1 and 120 months."
        };
    }
    return {
        membershipStartDate: startDate,
        membershipTenureMonths: tenure,
        membershipEndDate: addMonths(startDate, tenure)
    };
};
const validateTraining = (trainingTypes, customTrainingType) => {
    if (
        !Array.isArray(trainingTypes) ||
        trainingTypes.length === 0
    ) {
        return {
            error: "Please select at least one training type."
        };
    }
    const validTypes = trainingTypes.every((type) =>
        ALLOWED_TRAINING_TYPES.includes(type)
    );
    if (!validTypes) {
        return {
            error: "Invalid training type selected."
        };
    }
    if (
        trainingTypes.includes("Others") &&
        !String(customTrainingType || "").trim()
    ) {
        return {
            error: "Please specify the other training type."
        };
    }
    return {
        trainingTypes,
        customTrainingType: trainingTypes.includes("Others")
            ? String(customTrainingType).trim()
            : ""
    };
};
const getMembershipStatus = (endDate) => {
    if (!endDate) return "Unknown";
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const expiry = new Date(endDate);
    expiry.setUTCHours(0, 0, 0, 0);
    return expiry >= today ? "Active" : "Expired";
};
const parseOptionalDate = (value) => {
    if (value === "" || value === null || value === undefined) {
        return null;
    }
    return parseDateOnly(value);
};
const validatePayment = (amountToBePaid, amountPaid) => {
    const total = Number(amountToBePaid);
    const paid = Number(amountPaid);
    if (
        !Number.isFinite(total) ||
        !Number.isFinite(paid) ||
        total < 0 ||
        paid < 0
    ) {
        return { error: "Please enter valid payment amounts." };
    }
    if (paid > total) {
        return {
            error: "Amount paid cannot be greater than amount to be paid."
        };
    }
    return {
        amountToBePaid: total,
        amountPaid: paid,
        pendingAmount: total - paid
    };
};
const validateTrainerAssignment = async ({
    trainerRequired,
    assignedTrainer,
    trainingTypes,
    customTrainingType,
    gymId
}) => {
    if (trainerRequired !== true && trainerRequired !== false) {
        return { error: "Please specify whether a trainer is required." };
    }
    if (!trainerRequired) {
        return { assignedTrainer: null };
    }
    if (!assignedTrainer || !mongoose.Types.ObjectId.isValid(assignedTrainer)) {
        return { error: "Please select a trainer." };
    }
    const trainer = await Trainer.findOne({
        _id: assignedTrainer,
        gymId,
        status: "active"
    });
    if (!trainer) {
        return { error: "Selected trainer is unavailable." };
    }
    const memberTypes = trainingTypes.flatMap((type) => {
        if (type === "Others") {
            return [String(customTrainingType || "").trim().toLowerCase()];
        }
        return type.split("+").map((item) => item.trim().toLowerCase());
    });
    const trainerTypes = (trainer.specialities || []).flatMap((type) => {
        if (type === "Others") {
            return [
                String(trainer.customSpeciality || "").trim().toLowerCase()
            ];
        }
        return type.split("+").map((item) => item.trim().toLowerCase());
    });
    const matches = memberTypes.some((type) =>
        type && trainerTypes.includes(type)
    );
    if (!matches) {
        return {
            error: "Selected trainer does not match the member's training type."
        };
    }
    return { assignedTrainer: trainer._id };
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
            membershipTenureMonths,
            amountToBePaid,
            amountPaid,
            trainerRequired,
            assignedTrainer,
            reminderDate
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
        // TRAINING VALIDATION
        const training = validateTraining(
            trainingTypes,
            customTrainingType
        );
        // IMPORTANT: Check only training.error
        if (training.error) {
            return res.status(400).json({
                message: training.error
            });
        }
        // MEMBERSHIP VALIDATION
        const membership = validateMembership(
            membershipStartDate,
            membershipTenureMonths
        );
        if (membership.error) {
            return res.status(400).json({
                message: membership.error
            });
        }
        // PAYMENT VALIDATION
        const payment = validatePayment(
            amountToBePaid,
            amountPaid
        );
        if (payment.error) {
            return res.status(400).json({
                message: payment.error
            });
        }
        // REMINDER DATE VALIDATION
        const parsedReminderDate = parseOptionalDate(reminderDate);
        if (reminderDate && !parsedReminderDate) {
            return res.status(400).json({
                message: "Please provide a valid reminder date."
            });
        }
        // TRAINER VALIDATION
        const trainerAssignment = await validateTrainerAssignment({
            trainerRequired,
            assignedTrainer,
            trainingTypes: training.trainingTypes,
            customTrainingType: training.customTrainingType,
            gymId: req.user.gymId
        });
        if (trainerAssignment.error) {
            return res.status(400).json({
                message: trainerAssignment.error
            });
        }
        // GYM VALIDATION
        const gym = await Gym.findById(req.user.gymId);
        if (!gym || gym.status !== "active") {
            return res.status(403).json({
                message: "Your gym account is unavailable."
            });
        }
        // DUPLICATE EMAIL CHECK
        const existingMember = await User.findOne({
            email: normalizedEmail
        });
        if (existingMember) {
            return res.status(409).json({
                message: "This email is already registered."
            });
        }
        // CREATE MEMBER
        const member = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            phone: phone.trim(),
            role: "member",
            gymId: req.user.gymId,
            status: "active",
            trainingTypes: training.trainingTypes,
            customTrainingType: training.customTrainingType,
            membershipStartDate: membership.membershipStartDate,
            membershipTenureMonths: membership.membershipTenureMonths,
            membershipEndDate: membership.membershipEndDate,
            membershipPlanAmount: payment.amountToBePaid,
            amountToBePaid: payment.amountToBePaid,
            amountPaid: payment.amountPaid,
            pendingAmount: payment.pendingAmount,
            trainerRequired,
            assignedTrainer: trainerAssignment.assignedTrainer,
            reminderDate: parsedReminderDate
        });
        // RECORD INITIAL PAYMENT
        if (payment.amountPaid > 0) {
            await Payment.create({
                gymId: req.user.gymId,
                memberId: member._id,
                amount: payment.amountPaid,
                paymentDate: new Date(),
                paymentMethod: "other",
                note: "Initial membership payment"
            });
        }
        return res.status(201).json({
            message: "Member added successfully.",
            member: {
                ...member.toObject(),
                membershipStatus: getMembershipStatus(
                    member.membershipEndDate
                )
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
        const gym = await Gym.findById(req.user.gymId);
        if (!gym) {
            return res.status(404).json({
                message: "Gym not found."
            });
        }
        const {
            name,
            email,
            phone,
            trainingTypes,
            customTrainingType,
            membershipStartDate,
            membershipTenureMonths,
            amountToBePaid,
            amountPaid,
            trainerRequired,
            assignedTrainer,
            reminderDate
        } = req.body;
        const member = await User.findOne({
            _id: req.params.id,
            gymId: gym._id,
            role: "member"
        });
        if (!member) {
            return res.status(404).json({
                message: "Member not found."
            });
        }
        // Validate training details
        const training = validateTraining(
            trainingTypes,
            customTrainingType
        );
        if (training.error) {
            return res.status(400).json({
                message: training.error
            });
        }
        // Validate membership details
        const membership = validateMembership(
            membershipStartDate,
            membershipTenureMonths
        );
        if (membership.error) {
            return res.status(400).json({
                message: membership.error
            });
        }
        // Validate payment details
        const payment = validatePayment(
            amountToBePaid,
            amountPaid
        );
        if (payment.error) {
            return res.status(400).json({
                message: payment.error
            });
        }
        // Validate trainer assignment
        const trainerAssignment = await validateTrainerAssignment({
            trainerRequired: trainerRequired === true || trainerRequired === "true",
            assignedTrainer,
            trainingTypes: training.trainingTypes,
            customTrainingType: training.customTrainingType,
            gymId: gym._id
        });
        if (trainerAssignment.error) {
            return res.status(400).json({
                message: trainerAssignment.error
            });
        }
        // Validate reminder date
        const parsedReminderDate = parseOptionalDate(reminderDate);
        if (reminderDate && !parsedReminderDate) {
            return res.status(400).json({
                message: "Please enter a valid reminder date."
            });
        }
        const previousAmountPaid = Number(member.amountPaid || 0);
        const additionalPayment =
            payment.amountPaid - previousAmountPaid;
        // Update member details
        member.name = name?.trim();
        member.email = email?.trim().toLowerCase();
        member.phone = phone?.trim();
        member.trainingTypes = training.trainingTypes;
        member.customTrainingType = training.customTrainingType;
        member.membershipStartDate = membership.membershipStartDate;
        member.membershipTenureMonths = membership.membershipTenureMonths;
        member.membershipEndDate = membership.membershipEndDate;
        member.membershipPlanAmount = payment.amountToBePaid;
        member.amountToBePaid = payment.amountToBePaid;
        member.amountPaid = payment.amountPaid;
        member.pendingAmount = payment.pendingAmount;
        member.trainerRequired = trainerRequired === true || trainerRequired === "true";
        member.assignedTrainer = trainerAssignment.assignedTrainer;
        member.reminderDate = parsedReminderDate;
        await member.save();
        // RECORD ADDITIONAL PAYMENT
        if (additionalPayment > 0) {
            await Payment.create({
                gymId: gym._id,
                memberId: member._id,
                amount: additionalPayment,
                paymentDate: new Date(),
                paymentMethod: "other",
                note: "Additional membership payment"
            });
        }
        return res.status(200).json({
            message: "Member details updated successfully.",
            member
        });
    } catch (error) {
        console.error("Update Member Error:", error);
        return res.status(500).json({
            message: "Failed to update member.",
            error: error.message
        });
    }
};
// RENEW MEMBERSHIP

export const renewMembership = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            membershipStartDate,
            membershipTenureMonths,
            newPlanAmount,
            amountReceivedNow,
            reminderDate
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid member ID."
            });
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

        const planAmount = Number(newPlanAmount);
        const receivedAmount = Number(amountReceivedNow);

        if (
            !Number.isFinite(planAmount) ||
            planAmount < 0 ||
            !Number.isFinite(receivedAmount) ||
            receivedAmount < 0
        ) {
            return res.status(400).json({
                message: "Please enter valid renewal payment amounts."
            });
        }

        const previousPlanAmount = Number(
            member.membershipPlanAmount ?? member.amountToBePaid ?? 0
        );

        const previousPaidAmount = Number(member.amountPaid || 0);

        const previousPendingAmount = Math.max(
            0,
            Number(
                member.pendingAmount ??
                (Number(member.amountToBePaid || 0) - previousPaidAmount)
            )
        );

        const totalDue = previousPendingAmount + planAmount;

        if (receivedAmount > totalDue) {
            return res.status(400).json({
                message: "Amount received cannot be greater than total payable amount."
            });
        }

        const parsedReminderDate = parseOptionalDate(reminderDate);

        if (reminderDate && !parsedReminderDate) {
            return res.status(400).json({
                message: "Please provide a valid payment reminder date."
            });
        }

        const remainingPending = totalDue - receivedAmount;

        // Preserve the previous membership before updating it.
        member.membershipHistory.push({
            membershipStartDate: member.membershipStartDate,
            membershipEndDate: member.membershipEndDate,
            membershipTenureMonths: member.membershipTenureMonths,
            membershipPlanAmount: previousPlanAmount,
            amountToBePaid: Number(member.amountToBePaid || 0),
            amountPaid: previousPaidAmount,
            pendingAmount: previousPendingAmount,
            renewedAt: new Date()
        });

        // Update current membership.
        member.membershipStartDate = membership.membershipStartDate;
        member.membershipTenureMonths = membership.membershipTenureMonths;
        member.membershipEndDate = membership.membershipEndDate;

        member.membershipPlanAmount = planAmount;
        member.amountToBePaid = totalDue;
        member.amountPaid = receivedAmount;
        member.pendingAmount = remainingPending;

        member.reminderDate = parsedReminderDate;
        member.status = "active";

        await member.save();

        // Record the payment actually received during renewal.
        if (receivedAmount > 0) {
            await Payment.create({
                gymId: req.user.gymId,
                memberId: member._id,
                amount: receivedAmount,
                paymentDate: new Date(),
                paymentMethod: "other",
                note: "Membership renewal payment"
            });
        }

        return res.status(200).json({
            message: "Membership renewed successfully.",
            member: {
                ...member.toObject(),
                membershipStatus: getMembershipStatus(
                    member.membershipEndDate
                )
            },
            calculation: {
                previousPlanAmount,
                previousPaidAmount,
                previousPendingAmount,
                newPlanAmount: planAmount,
                totalDue,
                amountReceivedNow: receivedAmount,
                remainingPending
            }
        });

    } catch (error) {
        console.error("Renew membership error:", error);

        return res.status(500).json({
            message: "Unable to renew membership."
        });
    }
};

// IMPORT MULTIPLE MEMBERS FROM EXCEL
export const importMembers = async (req, res) => {
    try {
        const { members } = req.body;
        if (!req.user.gymId) {
            return res.status(403).json({
                message: "Gym account not found."
            });
        }
        if (!Array.isArray(members) || members.length === 0) {
            return res.status(400).json({
                message: "Excel file does not contain any member records."
            });
        }
        if (members.length > 500) {
            return res.status(400).json({
                message: "You can import a maximum of 500 members at a time."
            });
        }
        const gym = await Gym.findById(req.user.gymId);
        if (!gym || gym.status !== "active") {
            return res.status(403).json({
                message: "Your gym account is unavailable."
            });
        }
        const imported = [];
        const failed = [];
        const seenEmails = new Set();
        for (let index = 0; index < members.length; index++) {
            const row = members[index] || {};
            const rowNumber = index + 2;
            try {
                // Only name is compulsory.
                const name = String(row.name || "").trim();
                if (!name) {
                    throw new Error("Member name is required.");
                }
                // Optional email and phone.
                const email = String(row.email || "")
                    .trim()
                    .toLowerCase();
                const phone = String(row.phone || "").trim();
                if (
                    email &&
                    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
                ) {
                    throw new Error("Invalid email address.");
                }
                // Check duplicate emails only when email exists.
                if (email) {
                    if (seenEmails.has(email)) {
                        throw new Error(
                            "Duplicate email found in this Excel file."
                        );
                    }
                    seenEmails.add(email);
                    const existingMember = await User.findOne({ email });
                    if (existingMember) {
                        throw new Error(
                            "This email is already registered."
                        );
                    }
                }
                // OPTIONAL TRAINING DETAILS
                const trainingTypes = Array.isArray(row.trainingTypes)
                    ? row.trainingTypes
                        .map(type => String(type).trim())
                        .filter(Boolean)
                    : String(row.trainingTypes || "")
                        .split(/[,;+]/)
                        .map(type => type.trim())
                        .filter(Boolean);
                const validTypes = trainingTypes.every(type =>
                    ALLOWED_TRAINING_TYPES.includes(type)
                );
                if (!validTypes) {
                    throw new Error("Invalid training type selected.");
                }
                const customTrainingType = String(
                    row.customTrainingType || ""
                ).trim();
                // OPTIONAL MEMBERSHIP DATES
                const startDateValue = String(
                    row.membershipStartDate || ""
                ).trim();
                const endDateValue = String(
                    row.membershipEndDate || ""
                ).trim();
                const startDate = startDateValue
                    ? parseDateOnly(startDateValue)
                    : null;
                const endDate = endDateValue
                    ? parseDateOnly(endDateValue)
                    : null;
                if (startDateValue && !startDate) {
                    throw new Error("Invalid membership start date.");
                }
                if (endDateValue && !endDate) {
                    throw new Error("Invalid membership end date.");
                }
                let tenure = null;
                // Calculate tenure only when both dates are provided.
                if (startDate && endDate) {
                    const calculatedTenure =
                        (endDate.getUTCFullYear() - startDate.getUTCFullYear()) * 12 +
                        (endDate.getUTCMonth() - startDate.getUTCMonth());
                    const adjustedTenure =
                        endDate.getUTCDate() < startDate.getUTCDate()
                            ? calculatedTenure - 1
                            : calculatedTenure;
                    if (
                        !Number.isInteger(adjustedTenure) ||
                        adjustedTenure < 1 ||
                        adjustedTenure > 120
                    ) {
                        throw new Error(
                            "Membership end date must be after start date and within 120 months."
                        );
                    }
                    tenure = adjustedTenure;
                }
                // OPTIONAL PAYMENT DETAILS
                const totalValue =
                    row.amountToBePaid === "" ||
                        row.amountToBePaid === null ||
                        row.amountToBePaid === undefined
                        ? 0
                        : Number(
                            String(row.amountToBePaid).replace(/[,₹\s]/g, "")
                        );
                const paidValue =
                    row.amountPaid === "" ||
                        row.amountPaid === null ||
                        row.amountPaid === undefined
                        ? 0
                        : Number(
                            String(row.amountPaid).replace(/[,₹\s]/g, "")
                        );
                const payment = validatePayment(
                    totalValue,
                    paidValue
                );
                if (payment.error) {
                    throw new Error(payment.error);
                }
                // OPTIONAL REMINDER DATE
                const reminderDateValue = String(
                    row.reminderDate || ""
                ).trim();
                const parsedReminderDate = reminderDateValue
                    ? parseOptionalDate(reminderDateValue)
                    : null;
                if (reminderDateValue && !parsedReminderDate) {
                    throw new Error("Invalid payment reminder date.");
                }
                // Excel import does not assign trainers automatically.
                const member = await User.create({
                    name,
                    ...(email ? { email } : {}),
                    ...(phone ? { phone } : {}),
                    role: "member",
                    gymId: req.user.gymId,
                    status: "active",
                    trainingTypes,
                    customTrainingType,
                    membershipStartDate: startDate,
                    membershipTenureMonths: tenure,
                    membershipEndDate: endDate,
                    membershipPlanAmount: payment.amountToBePaid,
                    amountToBePaid: payment.amountToBePaid,
                    amountPaid: payment.amountPaid,
                    pendingAmount: payment.pendingAmount,
                    trainerRequired: false,
                    assignedTrainer: null,
                    reminderDate: parsedReminderDate
                });
                imported.push({
                    row: rowNumber,
                    name: member.name,
                    email: member.email || ""
                });
            } catch (error) {
                if (error.code === 11000) {
                    failed.push({
                        row: rowNumber,
                        name: String(row.name || ""),
                        email: String(row.email || ""),
                        reason: "This email is already registered."
                    });
                    continue;
                }
                failed.push({
                    row: rowNumber,
                    name: String(row.name || ""),
                    email: String(row.email || ""),
                    reason: error.message || "Unable to import this member."
                });
            }
        }
        return res.status(200).json({
            message: "Excel import completed.",
            summary: {
                total: members.length,
                imported: imported.length,
                failed: failed.length
            },
            imported,
            failed
        });
    } catch (error) {
        console.error("Import members error:", error);
        return res.status(500).json({
            message: "Unable to import members."
        });
    }
};

export const getMonthlyPayments = async (req, res) => {
    try {
        const result = await User.aggregate([
            {
                $match: {
                    gymId: new mongoose.Types.ObjectId(
                        String(req.user.gymId)
                    ),
                    role: "member"
                }
            },
            {
                $group: {
                    _id: null,
                    totalAmount: {
                        $sum: {
                            $ifNull: ["$amountPaid", 0]
                        }
                    }
                }
            }
        ]);

        return res.status(200).json({
            totalAmount: result[0]?.totalAmount || 0
        });

    } catch (error) {
        console.error("Monthly payments error:", error);

        return res.status(500).json({
            message: "Unable to calculate payments."
        });
    }
};

