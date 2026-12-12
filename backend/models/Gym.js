
import mongoose from "mongoose";

const gymSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, required: true },
  status: { type: String, enum: ["active", "suspended"], default: "active" },
  subscriptionStatus: { type: String, enum: ["trial", "active", "expired"], default: "trial" }
}, { timestamps: true });

export default mongoose.model("Gym", gymSchema);
