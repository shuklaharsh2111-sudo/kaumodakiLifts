
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    phone: {
      type: String,
      required: true,
      trim: true
    },

    password: {
      type: String,
      required: function () {
        return this.role === "gym_owner";
      },
      select: false
    },

    role: {
      type: String,
      enum: ["gym_owner", "member"],
      default: "member"
    },

    gymId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Gym",
      default: null
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    },

    trainingTypes: {
      type: [String],
      default: []
    },

    customTrainingType: {
      type: String,
      trim: true,
      default: ""
    },

    membershipStartDate: {
      type: Date,
      default: null
    },

    membershipTenureMonths: {
      type: Number,
      default: null,
      min: 1
    },

    membershipEndDate: {
      type: Date,
      default: null
    },

    // PAYMENT DETAILS
    amountToBePaid: {
      type: Number,
      default: 0,
      min: 0
    },

    amountPaid: {
      type: Number,
      default: 0,
      min: 0
    },

    pendingAmount: {
      type: Number,
      default: 0,
      min: 0
    },

    // TRAINER ASSIGNMENT
    trainerRequired: {
      type: Boolean,
      default: false
    },

    assignedTrainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trainer",
      default: null
    },

    // PAYMENT REMINDER
    reminderDate: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

userSchema.index({ gymId: 1, role: 1, createdAt: -1 });

export default mongoose.model("User", userSchema);
