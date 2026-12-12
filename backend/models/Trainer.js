
import mongoose from "mongoose";

const trainerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },

    phone: {
      type: String,
      required: true,
      trim: true
    },

    gymId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Gym",
      required: true
    },

    specialities: {
      type: [String],
      required: true,
      validate: {
        validator: (value) => value.length > 0,
        message: "At least one speciality is required."
      }
    },

    customSpeciality: {
      type: String,
      trim: true,
      default: ""
    },

    monthlySalary: {
      type: Number,
      required: true,
      min: 0
    },

    joiningDate: {
      type: Date,
      required: true
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    }
  },
  {
    timestamps: true
  }
);

trainerSchema.index(
  { gymId: 1, email: 1 },
  { unique: true }
);

trainerSchema.index({ gymId: 1, status: 1 });

export default mongoose.model("Trainer", trainerSchema);
