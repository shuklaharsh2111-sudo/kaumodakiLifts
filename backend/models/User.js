import mongoose from "mongoose";
const membershipHistorySchema = new mongoose.Schema(
    {
        membershipStartDate: { type: Date, default: null },
        membershipEndDate: { type: Date, default: null },
        membershipTenureMonths: { type: Number, default: null },
        membershipPlanAmount: { type: Number, default: 0 },
        amountToBePaid: { type: Number, default: 0 },
        amountPaid: { type: Number, default: 0 },
        pendingAmount: { type: Number, default: 0 },
        renewedAt: { type: Date, default: Date.now }
    },
    { _id: true }
);
const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            lowercase: true,
            trim: true,
            default: undefined
        },
        phone: {
            type: String,
            trim: true,
            default: undefined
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
        // Actual fee of the current membership plan.
        membershipPlanAmount: {
            type: Number,
            default: 0,
            min: 0
        },
        // Total payable, including any previous pending balance.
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
        // Preserves each completed membership before renewal.
        membershipHistory: {
            type: [membershipHistorySchema],
            default: []
        },
        trainerRequired: {
            type: Boolean,
            default: false
        },
        assignedTrainer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Trainer",
            default: null
        },
        reminderDate: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);
userSchema.index(
    { email: 1 },
    {
        unique: true,
        partialFilterExpression: {
            email: { $type: "string" }
        }
    }
);
userSchema.index({
    gymId: 1,
    role: 1,
    createdAt: -1
});
export default mongoose.model("User", userSchema);
