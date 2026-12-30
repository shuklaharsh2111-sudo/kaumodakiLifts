
import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
    {
        gymId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Gym",
            required: true,
            index: true
        },
        memberId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        amount: {
            type: Number,
            required: true,
            min: 0.01
        },
        paymentDate: {
            type: Date,
            default: Date.now,
            required: true
        },
        paymentMethod: {
            type: String,
            enum: ["cash", "upi", "card", "bank_transfer", "other"],
            default: "other"
        },
        note: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

paymentSchema.index({ gymId: 1, paymentDate: -1 });

export default mongoose.model("Payment", paymentSchema);
