import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Users,
    CreditCard,
    Wallet,
    Dumbbell,
    CalendarCheck,
    NotebookTabs,
    ChartNoAxesCombined,
    Settings,
    Plus,
    Search,
    X,
    Pencil,
    RefreshCw,
    CalendarDays,
    Mail,
    Phone,
    User,
    ChevronDown,
    IndianRupee,
    UserRound,
    Power,
    MessageCircle
} from "lucide-react";
import api from "../../services/api";
import MemberExcelActions from "./members/MemberExcelActions";
const TRAINING_OPTIONS = [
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
function PageHeader({ title, description }) {
    return (
        <div className="gym-page-header">
            <div>
                <span className="gym-eyebrow">KAUMODAKI LIFTS</span>
                <h1>{title}</h1>
                <p>{description}</p>
            </div>
        </div>
    );
}
function EmptyModule({ icon: Icon, title, description }) {
    return (
        <div className="module-empty">
            <div className="empty-icon">
                <Icon size={27} />
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
        </div>
    );
}
// DATE HELPERS
function formatDate(date) {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC"
    });
}
function getTodayString() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}
function isMembershipEndingOrExpired(endDate) {
    if (!endDate) return false;
    const expiryDate = endDate instanceof Date
        ? endDate.toISOString().slice(0, 10)
        : String(endDate).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
        return false;
    }
    return expiryDate <= getTodayString();
}
function getDateString(date) {
    const value = new Date(date);
    return [
        value.getUTCFullYear(),
        String(value.getUTCMonth() + 1).padStart(2, "0"),
        String(value.getUTCDate()).padStart(2, "0")
    ].join("-");
}
// WHATSAPP MEMBERSHIP REMINDER HELPERS
function isRenewalReminderDue(member) {
    if (!member?.membershipEndDate) return false;
    const expiryDate = getDateString(member.membershipEndDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
        return false;
    }
    return expiryDate <= getTodayString();
}
function getWhatsAppNumber(phone) {
    if (!phone) return "";
    let number = String(phone).replace(/\D/g, "");
    // Indian 10-digit mobile number
    if (number.length === 10) {
        number = `91${number}`;
    }
    // Only accept a plausible international mobile number
    if (number.length < 10 || number.length > 15) {
        return "";
    }
    return number;
}
function createMembershipReminder(member, gymName) {
    const expiryDate = getDateString(member.membershipEndDate);
    const formattedDate = formatDate(member.membershipEndDate);
    const today = getTodayString();
    if (expiryDate === today) {
        return `Hello ${member.name},
        Your ${gymName} gym membership is expiring on (${formattedDate})
        please renew your membership so your fitness journey continues without any interuption.
        Thank you,
        Team ${gymName}`;
    }
    return `Hello ${member.name},
    Your ${gymName} gym membership has expired on ${formattedDate}
    Please renew you membership so you can cotinue your fitness journey
    Thank you,
    Team ${gymName}`;
}
function addCalendarMonths(dateString, months) {
    if (!dateString || !months) return "";
    const [year, month, day] = dateString.split("-").map(Number);
    const firstOfTarget = new Date(
        Date.UTC(year, month - 1 + Number(months), 1)
    );
    const targetYear = firstOfTarget.getUTCFullYear();
    const targetMonth = firstOfTarget.getUTCMonth();
    const lastDay = new Date(
        Date.UTC(targetYear, targetMonth + 1, 0)
    ).getUTCDate();
    return getDateString(
        new Date(
            Date.UTC(targetYear, targetMonth, Math.min(day, lastDay))
        )
    );
}
function addDays(dateString, days) {
    if (!dateString) return getTodayString();
    const [year, month, day] = dateString.split("-").map(Number);
    return getDateString(
        new Date(Date.UTC(year, month - 1, day + days))
    );
}
const initialForm = {
    name: "",
    email: "",
    phone: "",
    trainingTypes: [],
    customTrainingType: "",
    membershipStartDate: getTodayString(),
    membershipTenureMonths: "1",
    amountToBePaid: "0",
    renewalPlanAmount: "0",
    renewalAmountReceivedNow: "0",
    amountPaid: "0",
    trainerRequired: false,
    assignedTrainer: "",
    reminderDate: ""
};
function MemberModal({
    open,
    onClose,
    onSave,
    saving,
    member,
    mode
}) {
    const [form, setForm] = useState(initialForm);
    const [error, setError] = useState("");
    const [trainers, setTrainers] = useState([]);
    const [trainersLoading, setTrainersLoading] = useState(false);
    useEffect(() => {
        if (!open) return;
        if (member) {
            setForm({
                name: member.name || "",
                email: member.email || "",
                phone: member.phone || "",
                trainingTypes: member.trainingTypes || [],
                customTrainingType: member.customTrainingType || "",
                membershipStartDate: getDateString(member.membershipStartDate),
                membershipTenureMonths: String(member.membershipTenureMonths || 1),
                amountToBePaid: String(member.amountToBePaid ?? 0),
                amountPaid: String(member.amountPaid ?? 0),
                trainerRequired: Boolean(member.trainerRequired),
                assignedTrainer: member.assignedTrainer?._id || member.assignedTrainer || "",
                reminderDate: member.reminderDate
                    ? getDateString(member.reminderDate)
                    : "",
                renewalPlanAmount: String(
                    member.membershipPlanAmount || member.amountToBePaid || 0
                ),
                renewalAmountReceivedNow: "0"
            });
        } else {
            setForm({
                ...initialForm,
                membershipStartDate: getTodayString()
            });
        }
        setError("");
    }, [open, member]);
    useEffect(() => {
        if (!open || mode === "renew") return;
        const fetchAvailableTrainers = async () => {
            try {
                setTrainersLoading(true);
                const { data } = await api.get("/trainers", {
                    params: { status: "active" }
                });
                setTrainers(data.trainers || []);
            } catch (error) {
                console.error("Unable to fetch trainers:", error);
                setTrainers([]);
            } finally {
                setTrainersLoading(false);
            }
        };
        fetchAvailableTrainers();
    }, [open, mode]);
    if (!open) return null;
    const endDate = addCalendarMonths(
        form.membershipStartDate,
        form.membershipTenureMonths
    );
    const totalAmount = Number(form.amountToBePaid || 0);
    const paidAmount = Number(form.amountPaid || 0);
    const pendingAmount = Math.max(0, totalAmount - paidAmount);
    const previousPlanAmount = Number(
        member?.membershipPlanAmount || member?.amountToBePaid || 0
    );
    const previousPaidAmount = Number(member?.amountPaid || 0);
    const previousPendingAmount = Math.max(
        0,
        Number(
            member?.pendingAmount ??
            (Number(member?.amountToBePaid || 0) - previousPaidAmount)
        )
    );
    const renewalPlanAmount = Number(form.renewalPlanAmount || 0);
    const renewalReceivedAmount = Number(
        form.renewalAmountReceivedNow || 0
    );
    const renewalTotalDue =
        previousPendingAmount + renewalPlanAmount;
    const renewalPendingAmount =
        renewalTotalDue - renewalReceivedAmount;
    const formatMoney = (amount) =>
        `₹${Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    const update = (e) => {
        const { name, value } = e.target;
        setForm((previous) => ({
            ...previous,
            [name]: value
        }));
    };
    const toggleTraining = (type) => {
        setForm((previous) => {
            const exists = previous.trainingTypes.includes(type);
            const nextTypes = exists
                ? previous.trainingTypes.filter((item) => item !== type)
                : [...previous.trainingTypes, type];
            return {
                ...previous,
                trainingTypes: nextTypes,
                customTrainingType:
                    type === "Others" && exists
                        ? ""
                        : previous.customTrainingType,
                assignedTrainer: ""
            };
        });
    };
    const matchingTrainers = trainers.filter((trainer) => {
        const memberTypes = form.trainingTypes.flatMap((type) => {
            if (type === "Others") {
                return [
                    form.customTrainingType.trim().toLowerCase()
                ];
            }
            return type.split("+").map((item) => item.trim().toLowerCase());
        });
        const trainerTypes = (trainer.specialities || []).flatMap((type) => {
            if (type === "Others") {
                return [
                    (trainer.customSpeciality || "").trim().toLowerCase()
                ];
            }
            return type.split("+").map((item) => item.trim().toLowerCase());
        });
        return memberTypes.some((type) =>
            type && trainerTypes.includes(type)
        );
    });
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        if (mode !== "renew" && !form.trainingTypes.length) {
            setError("Please select at least one training type.");
            return;
        }
        if (
            mode !== "renew" &&
            form.trainingTypes.includes("Others") &&
            !form.customTrainingType.trim()
        ) {
            setError("Please specify the other training type.");
            return;
        }
        if (!endDate) {
            setError("Please provide a valid membership duration.");
            return;
        }
        if (mode === "renew") {
            if (
                !Number.isFinite(renewalPlanAmount) ||
                !Number.isFinite(renewalReceivedAmount) ||
                renewalPlanAmount < 0 ||
                renewalReceivedAmount < 0
            ) {
                setError("Please enter valid renewal payment amounts.");
                return;
            }
            if (renewalReceivedAmount > renewalTotalDue) {
                setError(
                    "Amount received cannot be greater than total payable amount."
                );
                return;
            }
        }
        if (mode !== "renew") {
            if (
                !Number.isFinite(totalAmount) ||
                !Number.isFinite(paidAmount) ||
                totalAmount < 0 ||
                paidAmount < 0
            ) {
                setError("Please enter valid payment amounts.");
                return;
            }
            if (paidAmount > totalAmount) {
                setError("Amount paid cannot be greater than amount to be paid.");
                return;
            }
            if (form.trainerRequired && !form.assignedTrainer) {
                setError("Please select a trainer.");
                return;
            }
            if (
                form.trainerRequired &&
                !matchingTrainers.some(
                    (trainer) => trainer._id === form.assignedTrainer
                )
            ) {
                setError("Please select a trainer matching the training type.");
                return;
            }
        }
        const result = await onSave({
            ...form,
            amountToBePaid: totalAmount,
            amountPaid: paidAmount,
            trainerRequired: mode === "renew" ? undefined : form.trainerRequired,
            assignedTrainer: mode === "renew" ? undefined : form.assignedTrainer,
            reminderDate: form.reminderDate,
            renewalPlanAmount,
            renewalAmountReceivedNow: renewalReceivedAmount
        });
        if (result?.error) {
            setError(result.error);
        }
    };
    return (
        <div className="member-modal-overlay" onMouseDown={onClose}>
            <div
                className="member-modal"
                onMouseDown={(e) => e.stopPropagation()}
            >
                <div className="member-modal-header">
                    <div>
                        <span className="gym-eyebrow">MEMBER MANAGEMENT</span>
                        <h2>
                            {mode === "renew"
                                ? "Renew Membership"
                                : mode === "edit"
                                    ? "Edit Member"
                                    : "Add New Member"}
                        </h2>
                        <p>
                            {mode === "renew"
                                ? "Update the membership duration."
                                : "Enter the member's personal and membership details."}
                        </p>
                    </div>
                    <button
                        type="button"
                        className="modal-close"
                        onClick={onClose}
                        disabled={saving}
                    >
                        <X size={20} />
                    </button>
                </div>
                <form onSubmit={handleSubmit}>
                    {mode !== "renew" && (
                        <>
                            <div className="member-form-grid">
                                <div className="member-field full-width">
                                    <label>Full Name *</label>
                                    <div className="member-input-wrap">
                                        <User size={17} />
                                        <input
                                            name="name"
                                            value={form.name}
                                            onChange={update}
                                            placeholder="Enter full name"
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="member-field">
                                    <label>Contact Number *</label>
                                    <div className="member-input-wrap">
                                        <Phone size={17} />
                                        <input
                                            name="phone"
                                            type="tel"
                                            value={form.phone}
                                            onChange={update}
                                            placeholder="Enter contact number"
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="member-field">
                                    <label>Email Address *</label>
                                    <div className="member-input-wrap">
                                        <Mail size={17} />
                                        <input
                                            name="email"
                                            type="email"
                                            value={form.email}
                                            onChange={update}
                                            placeholder="Enter email"
                                            required
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="member-field training-field">
                                <label>Training Type *</label>
                                <p>Select all that apply.</p>
                                <div className="training-options">
                                    {TRAINING_OPTIONS.map((type) => (
                                        <label
                                            className={`training-option ${form.trainingTypes.includes(type)
                                                ? "selected"
                                                : ""
                                                }`}
                                            key={type}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={form.trainingTypes.includes(type)}
                                                onChange={() => toggleTraining(type)}
                                            />
                                            <span>{type}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                            {form.trainingTypes.includes("Others") && (
                                <div className="member-field">
                                    <label>Specify Other Training *</label>
                                    <input
                                        className="member-plain-input"
                                        name="customTrainingType"
                                        value={form.customTrainingType}
                                        onChange={update}
                                        placeholder="Enter training type"
                                        required
                                    />
                                </div>
                            )}
                            <div className="member-extra-section">
                                <h3>Payment Details</h3>
                                <div className="member-form-grid">
                                    <div className="member-field">
                                        <label>Amount to be Paid (₹) *</label>
                                        <div className="member-input-wrap">
                                            <IndianRupee size={17} />
                                            <input
                                                type="number"
                                                name="amountToBePaid"
                                                min="0"
                                                step="0.01"
                                                value={form.amountToBePaid}
                                                onChange={update}
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="member-field">
                                        <label>Amount Paid (₹) *</label>
                                        <div className="member-input-wrap">
                                            <IndianRupee size={17} />
                                            <input
                                                type="number"
                                                name="amountPaid"
                                                min="0"
                                                step="0.01"
                                                max={form.amountToBePaid || "0"}
                                                value={form.amountPaid}
                                                onChange={update}
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="member-field full-width">
                                        <label>Pending Amount</label>
                                        <div className="member-pending-preview">
                                            ₹{pendingAmount.toLocaleString("en-IN", {
                                                minimumFractionDigits: 2,
                                                maximumFractionDigits: 2
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="member-extra-section">
                                <h3>Trainer Assignment</h3>
                                <div className="member-field">
                                    <label>Trainer Required? *</label>
                                    <div className="member-trainer-choice">
                                        <label>
                                            <input
                                                type="radio"
                                                name="trainerRequired"
                                                checked={form.trainerRequired === true}
                                                onChange={() =>
                                                    setForm((previous) => ({
                                                        ...previous,
                                                        trainerRequired: true,
                                                        assignedTrainer: ""
                                                    }))
                                                }
                                            />
                                            Yes
                                        </label>
                                        <label>
                                            <input
                                                type="radio"
                                                name="trainerRequired"
                                                checked={form.trainerRequired === false}
                                                onChange={() =>
                                                    setForm((previous) => ({
                                                        ...previous,
                                                        trainerRequired: false,
                                                        assignedTrainer: ""
                                                    }))
                                                }
                                            />
                                            No
                                        </label>
                                    </div>
                                </div>
                                {form.trainerRequired && (
                                    <div className="member-field">
                                        <label>Select Trainer *</label>
                                        <select
                                            className="member-plain-input"
                                            name="assignedTrainer"
                                            value={form.assignedTrainer}
                                            onChange={update}
                                            required
                                            disabled={trainersLoading}
                                        >
                                            <option value="">
                                                {trainersLoading
                                                    ? "Loading trainers..."
                                                    : "Select matching trainer"}
                                            </option>
                                            {matchingTrainers.map((trainer) => (
                                                <option
                                                    key={trainer._id}
                                                    value={trainer._id}
                                                >
                                                    {trainer.name} — {trainer.specialities
                                                        .map((item) =>
                                                            item === "Others"
                                                                ? trainer.customSpeciality || "Others"
                                                                : item
                                                        )
                                                        .join(", ")}
                                                </option>
                                            ))}
                                        </select>
                                        {!trainersLoading && matchingTrainers.length === 0 && (
                                            <p className="member-field-hint">
                                                No active trainer is available for the selected training type.
                                                Add a matching trainer from the Trainers section first.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                    <div className="member-form-grid membership-fields">
                        <div className="member-field">
                            <label>
                                {mode === "renew"
                                    ? "Renewal Start Date *"
                                    : "Membership Start Date *"}
                            </label>
                            <div className="member-input-wrap">
                                <CalendarDays size={17} />
                                <input
                                    type="date"
                                    name="membershipStartDate"
                                    value={form.membershipStartDate}
                                    onChange={update}
                                    required
                                />
                            </div>
                        </div>
                        <div className="member-field">
                            <label>Membership Tenure *</label>
                            <div className="member-input-wrap">
                                <input
                                    type="number"
                                    name="membershipTenureMonths"
                                    min="1"
                                    max="120"
                                    value={form.membershipTenureMonths}
                                    onChange={update}
                                    required
                                />
                                <span className="month-suffix">Months</span>
                            </div>
                        </div>
                    </div>

                    {mode === "renew" && (
                        <div className="member-extra-section">
                            <h3>Previous Membership Details</h3>

                            <div className="member-form-grid">
                                <div className="member-field">
                                    <label>Previous Plan Amount</label>
                                    <div className="member-pending-preview">
                                        {formatMoney(previousPlanAmount)}
                                    </div>
                                </div>

                                <div className="member-field">
                                    <label>Previous Amount Paid</label>
                                    <div className="member-pending-preview">
                                        {formatMoney(previousPaidAmount)}
                                    </div>
                                </div>

                                <div className="member-field">
                                    <label>Previous Pending Amount</label>
                                    <div className="member-pending-preview">
                                        {formatMoney(previousPendingAmount)}
                                    </div>
                                </div>

                                <div className="member-field">
                                    <label>Previous Duration</label>
                                    <div className="member-pending-preview">
                                        {member?.membershipTenureMonths || 0} Months
                                    </div>
                                </div>
                            </div>

                            <h3 style={{ marginTop: "22px" }}>
                                New Membership Payment
                            </h3>

                            <div className="member-form-grid">
                                <div className="member-field">
                                    <label>New Plan Amount (₹) *</label>
                                    <div className="member-input-wrap">
                                        <IndianRupee size={17} />
                                        <input
                                            type="number"
                                            name="renewalPlanAmount"
                                            min="0"
                                            step="0.01"
                                            value={form.renewalPlanAmount}
                                            onChange={update}
                                            required
                                        />
                                    </div>
                                    <p className="member-field-hint">
                                        You can update the previous plan amount.
                                    </p>
                                </div>

                                <div className="member-field">
                                    <label>Amount Received Now (₹) *</label>
                                    <div className="member-input-wrap">
                                        <IndianRupee size={17} />
                                        <input
                                            type="number"
                                            name="renewalAmountReceivedNow"
                                            min="0"
                                            step="0.01"
                                            value={form.renewalAmountReceivedNow}
                                            onChange={update}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="member-field">
                                    <label>Previous Pending Carried Forward</label>
                                    <div className="member-pending-preview">
                                        {formatMoney(previousPendingAmount)}
                                    </div>
                                </div>

                                <div className="member-field">
                                    <label>Total Payable</label>
                                    <div className="member-pending-preview">
                                        {formatMoney(renewalTotalDue)}
                                    </div>
                                </div>

                                <div className="member-field full-width">
                                    <label>Remaining Pending Amount</label>
                                    <div className="member-pending-preview">
                                        {formatMoney(renewalPendingAmount)}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="membership-end-preview">
                        <div>
                            <span>MEMBERSHIP END DATE</span>
                            <strong>{endDate ? formatDate(endDate) : "—"}</strong>
                        </div>
                        <CalendarDays size={23} />
                    </div>
                    <div className="member-extra-section">
                        <h3>Payment Reminder</h3>
                        <div className="member-field">
                            <label>Reminder Date</label>
                            <div className="member-input-wrap">
                                <CalendarDays size={17} />
                                <input
                                    type="date"
                                    name="reminderDate"
                                    value={form.reminderDate}
                                    onChange={update}
                                />
                            </div>
                            <p className="member-field-hint">
                                Select the date on which you want to follow up for pending payment.
                            </p>
                        </div>
                    </div>
                    {error && <div className="member-error">{error}</div>}
                    <div className="member-modal-actions">
                        <button
                            type="button"
                            className="member-cancel-btn"
                            onClick={onClose}
                            disabled={saving}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="member-submit-btn"
                            disabled={saving}
                        >
                            {saving
                                ? "Please wait..."
                                : mode === "renew"
                                    ? "Renew Membership"
                                    : mode === "edit"
                                        ? "Save Changes"
                                        : "Add Member"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
// OVERVIEW
export function GymOverview() {
    const [totalTrainers, setTotalTrainers] = useState(0);
    const [memberStats, setMemberStats] = useState({
        total: 0,
        active: 0,
        expired: 0
    });
    const [monthlyPayments, setMonthlyPayments] = useState(0);
    const [statsLoading, setStatsLoading] = useState(true);
    const [paymentsLoading, setPaymentsLoading] = useState(true);
    const { user } = useOutletContext();
    useEffect(() => {
        const fetchTrainerCount = async () => {
            try {
                const { data } = await api.get("/trainers");
                setTotalTrainers(data.total || 0);
            } catch (error) {
                console.error("Unable to fetch trainer count:", error);
            }
        };
        fetchTrainerCount();
    }, []);
    useEffect(() => {
        const fetchMemberStats = async () => {
            try {
                const { data } = await api.get("/members");
                const members = data.members || [];
                setMemberStats({
                    total: members.length,
                    active: members.filter(
                        member => member.membershipStatus === "Active"
                    ).length,
                    expired: members.filter(
                        member => member.membershipStatus === "Expired"
                    ).length
                });
            } catch (error) {
                console.error("Unable to fetch member statistics:", error);
            } finally {
                setStatsLoading(false);
            }
        };
        fetchMemberStats();
    }, []);
    useEffect(() => {
        const fetchMonthlyPayments = async () => {
            try {
                const { data } = await api.get("/members/monthly-payments");
                setMonthlyPayments(Number(data.totalAmount || 0));
            } catch (error) {
                console.error("Unable to fetch monthly payments:", error);
                setMonthlyPayments(0);
            } finally {
                setPaymentsLoading(false);
            }
        };
        fetchMonthlyPayments();
    }, []);
    const stats = [
        {
            label: "Total Members",
            value: memberStats.total,
            icon: Users
        },
        {
            label: "Active Memberships",
            value: memberStats.active,
            icon: Users
        },
        {
            label: "Expired Memberships",
            value: memberStats.expired,
            icon: CalendarCheck
        }
    ];
    const overviewStats = [
        {
            label: "Total Trainers",
            value: totalTrainers,
            icon: Dumbbell
        },
        {
            label: "Monthly Payments",
            value: paymentsLoading
                ? "..."
                : `₹${monthlyPayments.toLocaleString("en-IN", {
                    maximumFractionDigits: 2
                })}`,
            icon: CreditCard
        },
        {
            label: "Monthly Expenses",
            value: "—",
            icon: Wallet
        }
    ];
    return (
        <>
            <PageHeader
                title="Overview"
                description={`Welcome to your gym dashboard, ${user.name}.`}
            />
            <div className="compact-member-stats">
                {stats.map(item => {
                    const Icon = item.icon;
                    return (
                        <div className="compact-stat-item" key={item.label}>
                            <div className="compact-stat-icon">
                                <Icon size={17} />
                            </div>
                            <span>{item.label}</span>
                            <strong>
                                {statsLoading ? "..." : item.value}
                            </strong>
                        </div>
                    );
                })}
            </div>
            <div className="overview-grid">
                {overviewStats.map(item => {
                    const Icon = item.icon;
                    return (
                        <div className="overview-card" key={item.label}>
                            <div className="overview-card-icon">
                                <Icon size={21} />
                            </div>
                            <p>{item.label}</p>
                            <h2>{item.value}</h2>
                        </div>
                    );
                })}
            </div>
            <div className="overview-section">
                <h2>Welcome to Kaumodaki Lifts</h2>
                <p>
                    Manage your members, trainers, memberships and gym finances
                    from one place.
                </p>
            </div>
        </>
    );
}
// MEMBERS
export function GymMembers() {
    const { user } = useOutletContext();
    const gymName = user?.gymName || user?.gym?.gymName || "KAUMODAKI LIFTS";
    const [members, setMembers] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedMember, setSelectedMember] = useState(null);
    const [mode, setMode] = useState("add");
    const [notice, setNotice] = useState("");
    const fetchMembers = async () => {
        try {
            setLoading(true);
            const { data } = await api.get("/members", {
                params: { search }
            });
            setMembers(data.members || []);
        } catch (error) {
            setNotice(
                error.response?.data?.message || "Unable to load members."
            );
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        const timer = setTimeout(fetchMembers, 300);
        return () => clearTimeout(timer);
    }, [search]);
    const openAdd = () => {
        setSelectedMember(null);
        setMode("add");
        setModalOpen(true);
        setNotice("");
    };
    const openEdit = (member) => {
        setSelectedMember(member);
        setMode("edit");
        setModalOpen(true);
        setNotice("");
    };
    const openRenew = (member) => {
        setSelectedMember({
            ...member,
            membershipStartDate: addDays(
                getDateString(member.membershipEndDate),
                1
            ) < getTodayString()
                ? getTodayString()
                : addDays(getDateString(member.membershipEndDate), 1)
        });
        setMode("renew");
        setModalOpen(true);
        setNotice("");
    };
    const sendWhatsAppReminder = (member) => {
        if (!member.phone) {
            setNotice("Member contact number is not available.");
            return;
        }
        if (!isRenewalReminderDue(member)) {
            return;
        }
        const whatsappNumber = getWhatsAppNumber(member.phone);
        if (!whatsappNumber) {
            setNotice("Please check the member's mobile number.");
            return;
        }
        const message = createMembershipReminder(member, gymName);
        const whatsappUrl =
            `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    };
    const saveMember = async (form) => {
        try {
            setSaving(true);
            const payload = {
                ...form,
                membershipTenureMonths: Number(form.membershipTenureMonths),
                amountToBePaid: Number(form.amountToBePaid),
                amountPaid: Number(form.amountPaid)
            };
            if (mode === "edit") {
                await api.patch(
                    `/members/${selectedMember._id}`,
                    payload
                );
            } else if (mode === "renew") {
                await api.patch(
                    `/members/${selectedMember._id}/renew`,
                    {
                        membershipStartDate: form.membershipStartDate,
                        membershipTenureMonths: Number(
                            form.membershipTenureMonths
                        ),
                        newPlanAmount: Number(form.renewalPlanAmount),
                        amountReceivedNow: Number(
                            form.renewalAmountReceivedNow
                        ),
                        reminderDate: form.reminderDate || null
                    }
                );
            } else {
                await api.post("/members", payload);
            }
            setModalOpen(false);
            setNotice(
                mode === "edit"
                    ? "Member updated successfully."
                    : mode === "renew"
                        ? "Membership renewed successfully."
                        : "Member added successfully."
            );
            await fetchMembers();
            return { success: true };
        } catch (error) {
            return {
                error:
                    typeof error.response?.data?.message === "string"
                        ? error.response.data.message
                        : "Something went wrong. Please try again."
            };
        } finally {
            setSaving(false);
        }
    };
    const activeCount = members.filter(
        (member) => member.membershipStatus === "Active"
    ).length;
    const expiredCount = members.filter(
        (member) => member.membershipStatus === "Expired"
    ).length;
    return (
        <>
            <div className="members-page-heading">
                <PageHeader
                    title="Members"
                    description="Manage your gym members and memberships."
                />
                <button className="add-member-btn" onClick={openAdd}>
                    <Plus size={18} />
                    Add Member
                </button>
            </div>
            {notice && (
                <div className="member-notice">
                    <span>{notice}</span>
                    <button onClick={() => setNotice("")}>
                        <X size={16} />
                    </button>
                </div>
            )}
            <div className="members-table-card">
                <div className="members-table-toolbar">
                    <div>
                        <h3>All Members</h3>
                        <p>View and manage your registered members.</p>
                    </div>
                    <div className="member-search">
                        <Search size={17} />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name, email or contact..."
                        />
                        {search && (
                            <button onClick={() => setSearch("")}>
                                <X size={15} />
                            </button>
                        )}
                    </div>
                    <MemberExcelActions onImported={fetchMembers} />
                </div>
                {loading ? (
                    <div className="members-empty-state">
                        Loading members...
                    </div>
                ) : members.length === 0 ? (
                    <div className="members-empty-state">
                        <Users size={35} />
                        <h3>No members found</h3>
                        <p>
                            {search
                                ? "Try another search term."
                                : "Start by adding your first gym member."}
                        </p>
                        {!search && (
                            <button className="add-member-btn" onClick={openAdd}>
                                <Plus size={17} />
                                Add First Member
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="members-table-scroll">
                        <table className="members-table">
                            <thead>
                                <tr>
                                    <th>Member</th>
                                    <th>Training Type</th>
                                    <th>Start Date</th>
                                    <th>End Date</th>
                                    <th>Membership</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {members.map((member) => (
                                    <tr key={member._id}>
                                        <td>
                                            <div className="member-name-cell">
                                                <div className="member-avatar">
                                                    {member.name?.charAt(0)?.toUpperCase()}
                                                </div>
                                                <div>
                                                    <strong>{member.name}</strong>
                                                    <span>{member.email}</span>
                                                    <span>{member.phone}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="member-training-list">
                                                {member.trainingTypes?.map((type) => (
                                                    <span key={type}>
                                                        {type === "Others"
                                                            ? member.customTrainingType || "Others"
                                                            : type}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td>{formatDate(member.membershipStartDate)}</td>
                                        <td>{formatDate(member.membershipEndDate)}</td>
                                        <td>
                                            <span
                                                className={`membership-badge ${member.membershipStatus === "Active"
                                                    ? "active"
                                                    : "expired"
                                                    } ${isMembershipEndingOrExpired(member.membershipEndDate)
                                                        ? "expiry-alert"
                                                        : ""
                                                    }`}
                                                title={
                                                    isMembershipEndingOrExpired(member.membershipEndDate)
                                                        ? "Membership expired or expires today!"
                                                        : member.membershipStatus
                                                }
                                            >
                                                {member.membershipStatus}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="member-action-buttons">
                                                {isRenewalReminderDue(member) &&
                                                    getWhatsAppNumber(member.phone) && (
                                                        <button
                                                            type="button"
                                                            className="whatsapp-action-btn"
                                                            title="Send membership renewal reminder on WhatsApp"
                                                            onClick={() => sendWhatsAppReminder(member)}
                                                        >
                                                            <MessageCircle size={17} />
                                                        </button>
                                                    )}
                                                <button
                                                    title="Edit member"
                                                    onClick={() => openEdit(member)}
                                                >
                                                    <Pencil size={16} />
                                                </button>
                                                <button
                                                    title="Renew membership"
                                                    onClick={() => openRenew(member)}
                                                >
                                                    <RefreshCw size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            <MemberModal
                open={modalOpen}
                onClose={() => !saving && setModalOpen(false)}
                onSave={saveMember}
                saving={saving}
                member={selectedMember}
                mode={mode}
            />
        </>
    );
}
// TRAINERS MODULE
const TRAINER_SPECIALITIES = [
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
const initialTrainerForm = {
    name: "",
    email: "",
    phone: "",
    specialities: [],
    customSpeciality: "",
    monthlySalary: "",
    joiningDate: getTodayString()
};
function TrainerModal({ open, onClose, onSave, saving, trainer }) {
    const [form, setForm] = useState(initialTrainerForm);
    const [error, setError] = useState("");
    useEffect(() => {
        if (!open) return;
        if (trainer) {
            setForm({
                name: trainer.name || "",
                email: trainer.email || "",
                phone: trainer.phone || "",
                specialities: trainer.specialities || [],
                customSpeciality: trainer.customSpeciality || "",
                monthlySalary: String(trainer.monthlySalary ?? ""),
                joiningDate: trainer.joiningDate
                    ? getDateString(trainer.joiningDate)
                    : getTodayString()
            });
        } else {
            setForm({
                ...initialTrainerForm,
                joiningDate: getTodayString()
            });
        }
        setError("");
    }, [open, trainer]);
    if (!open) return null;
    const update = (e) => {
        setForm(previous => ({
            ...previous,
            [e.target.name]: e.target.value
        }));
    };
    const toggleSpeciality = (speciality) => {
        setForm(previous => {
            const exists = previous.specialities.includes(speciality);
            return {
                ...previous,
                specialities: exists
                    ? previous.specialities.filter(item => item !== speciality)
                    : [...previous.specialities, speciality],
                customSpeciality:
                    speciality === "Others" && exists
                        ? ""
                        : previous.customSpeciality
            };
        });
    };
    const submit = async (e) => {
        e.preventDefault();
        setError("");
        if (!form.specialities.length) {
            setError("Please select at least one speciality.");
            return;
        }
        if (
            form.specialities.includes("Others") &&
            !form.customSpeciality.trim()
        ) {
            setError("Please specify the other speciality.");
            return;
        }
        const result = await onSave(form);
        if (result?.error) {
            setError(result.error);
        }
    };
    return (
        <div
            className="trainer-modal-overlay"
            onMouseDown={onClose}
        >
            <div
                className="trainer-modal"
                onMouseDown={e => e.stopPropagation()}
            >
                <div className="trainer-modal-header">
                    <div>
                        <span className="gym-eyebrow">TRAINER MANAGEMENT</span>
                        <h2>{trainer ? "Edit Trainer" : "Add New Trainer"}</h2>
                        <p>
                            Enter trainer details and professional information.
                        </p>
                    </div>
                    <button type="button" onClick={onClose}>
                        <X size={19} />
                    </button>
                </div>
                <form onSubmit={submit}>
                    <div className="trainer-form-grid">
                        <div className="trainer-field full">
                            <label>Trainer Name *</label>
                            <div className="trainer-input">
                                <User size={17} />
                                <input
                                    name="name"
                                    value={form.name}
                                    onChange={update}
                                    placeholder="Enter trainer name"
                                    required
                                />
                            </div>
                        </div>
                        <div className="trainer-field">
                            <label>Email Address *</label>
                            <div className="trainer-input">
                                <Mail size={17} />
                                <input
                                    type="email"
                                    name="email"
                                    value={form.email}
                                    onChange={update}
                                    placeholder="Enter email"
                                    required
                                />
                            </div>
                        </div>
                        <div className="trainer-field">
                            <label>Contact Number *</label>
                            <div className="trainer-input">
                                <Phone size={17} />
                                <input
                                    type="tel"
                                    name="phone"
                                    value={form.phone}
                                    onChange={update}
                                    placeholder="Enter contact number"
                                    required
                                />
                            </div>
                        </div>
                        <div className="trainer-field full">
                            <label>Speciality *</label>
                            <p>Select all applicable specialities.</p>
                            <div className="trainer-speciality-options">
                                {TRAINER_SPECIALITIES.map(speciality => (
                                    <label
                                        key={speciality}
                                        className={
                                            form.specialities.includes(speciality)
                                                ? "selected"
                                                : ""
                                        }
                                    >
                                        <input
                                            type="checkbox"
                                            checked={form.specialities.includes(speciality)}
                                            onChange={() => toggleSpeciality(speciality)}
                                        />
                                        {speciality}
                                    </label>
                                ))}
                            </div>
                        </div>
                        {form.specialities.includes("Others") && (
                            <div className="trainer-field full">
                                <label>Specify Other Speciality *</label>
                                <input
                                    className="trainer-plain-input"
                                    name="customSpeciality"
                                    value={form.customSpeciality}
                                    onChange={update}
                                    placeholder="Enter speciality"
                                    required
                                />
                            </div>
                        )}
                        <div className="trainer-field">
                            <label>Monthly Salary (₹) *</label>
                            <div className="trainer-input">
                                <IndianRupee size={16} />
                                <input
                                    type="number"
                                    name="monthlySalary"
                                    min="0"
                                    max="100000000"
                                    value={form.monthlySalary}
                                    onChange={update}
                                    placeholder="Enter monthly salary"
                                    required
                                />
                            </div>
                        </div>
                        <div className="trainer-field">
                            <label>Joining Date *</label>
                            <div className="trainer-input">
                                <CalendarDays size={17} />
                                <input
                                    type="date"
                                    name="joiningDate"
                                    value={form.joiningDate}
                                    onChange={update}
                                    required
                                />
                            </div>
                        </div>
                    </div>
                    {error && (
                        <div className="trainer-error">{error}</div>
                    )}
                    <div className="trainer-modal-actions">
                        <button
                            type="button"
                            className="trainer-cancel"
                            onClick={onClose}
                            disabled={saving}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="trainer-submit"
                            disabled={saving}
                        >
                            {saving
                                ? "Please wait..."
                                : trainer
                                    ? "Save Changes"
                                    : "Add Trainer"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
export function GymTrainers() {
    const [trainers, setTrainers] = useState([]);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedTrainer, setSelectedTrainer] = useState(null);
    const [notice, setNotice] = useState("");
    const fetchTrainers = async () => {
        try {
            setLoading(true);
            const { data } = await api.get("/trainers", {
                params: {
                    search,
                    status: statusFilter === "all" ? "" : statusFilter
                }
            });
            setTrainers(data.trainers || []);
        } catch (error) {
            setNotice(
                error.response?.data?.message || "Unable to load trainers."
            );
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        const timer = setTimeout(fetchTrainers, 300);
        return () => clearTimeout(timer);
    }, [search, statusFilter]);
    const openAdd = () => {
        setSelectedTrainer(null);
        setModalOpen(true);
        setNotice("");
    };
    const openEdit = (trainer) => {
        setSelectedTrainer(trainer);
        setModalOpen(true);
        setNotice("");
    };
    const saveTrainer = async (form) => {
        try {
            setSaving(true);
            const payload = {
                ...form,
                monthlySalary: Number(form.monthlySalary)
            };
            if (selectedTrainer) {
                await api.patch(
                    `/trainers/${selectedTrainer._id}`,
                    payload
                );
            } else {
                await api.post("/trainers", payload);
            }
            setModalOpen(false);
            setNotice(
                selectedTrainer
                    ? "Trainer updated successfully."
                    : "Trainer added successfully."
            );
            await fetchTrainers();
            return { success: true };
        } catch (error) {
            return {
                error:
                    error.response?.data?.message ||
                    "Unable to save trainer."
            };
        } finally {
            setSaving(false);
        }
    };
    const changeStatus = async (trainer) => {
        const nextStatus =
            trainer.status === "active" ? "inactive" : "active";
        try {
            await api.patch(
                `/trainers/${trainer._id}/status`,
                { status: nextStatus }
            );
            setNotice(
                nextStatus === "active"
                    ? "Trainer activated successfully."
                    : "Trainer deactivated successfully."
            );
            await fetchTrainers();
        } catch (error) {
            setNotice(
                error.response?.data?.message ||
                "Unable to update trainer status."
            );
        }
    };
    const activeCount = trainers.filter(
        trainer => trainer.status === "active"
    ).length;
    const inactiveCount = trainers.filter(
        trainer => trainer.status === "inactive"
    ).length;
    const totalSalary = trainers
        .filter(trainer => trainer.status === "active")
        .reduce(
            (sum, trainer) => sum + Number(trainer.monthlySalary || 0),
            0
        );
    return (
        <>
            <div className="trainers-page-heading">
                <PageHeader
                    title="Trainers"
                    description="Manage your gym trainers, specialities and salaries."
                />
                <button className="add-trainer-btn" onClick={openAdd}>
                    <Plus size={18} />
                    Add Trainer
                </button>
            </div>
            {notice && (
                <div className="trainer-notice">
                    <span>{notice}</span>
                    <button onClick={() => setNotice("")}>
                        <X size={16} />
                    </button>
                </div>
            )}
            <div className="trainers-table-card">
                <div className="trainers-toolbar">
                    <div>
                        <h3>All Trainers</h3>
                        <p>View and manage your gym trainers.</p>
                    </div>
                    <div className="trainers-filters">
                        <div className="trainer-search">
                            <Search size={16} />
                            <input
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search trainer..."
                            />
                            {search && (
                                <button onClick={() => setSearch("")}>
                                    <X size={15} />
                                </button>
                            )}
                        </div>
                        <select
                            value={statusFilter}
                            onChange={e => setStatusFilter(e.target.value)}
                        >
                            <option value="all">All Trainers</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    </div>
                </div>
                {loading ? (
                    <div className="trainers-empty">
                        Loading trainers...
                    </div>
                ) : trainers.length === 0 ? (
                    <div className="trainers-empty">
                        <Dumbbell size={35} />
                        <h3>No trainers found</h3>
                        <p>
                            {search || statusFilter !== "all"
                                ? "Try changing your search or filter."
                                : "Start by adding your first gym trainer."}
                        </p>
                        {!search && statusFilter === "all" && (
                            <button
                                className="add-trainer-btn"
                                onClick={openAdd}
                            >
                                <Plus size={17} />
                                Add First Trainer
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="trainers-table-scroll">
                        <table className="trainers-table">
                            <thead>
                                <tr>
                                    <th>Trainer</th>
                                    <th>Contact</th>
                                    <th>Speciality</th>
                                    <th>Monthly Salary</th>
                                    <th>Joining Date</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {trainers.map(trainer => (
                                    <tr key={trainer._id}>
                                        <td>
                                            <div className="trainer-name-cell">
                                                <div className="trainer-avatar">
                                                    {trainer.name?.charAt(0)?.toUpperCase()}
                                                </div>
                                                <div>
                                                    <strong>{trainer.name}</strong>
                                                    <span>{trainer.email}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>{trainer.phone}</td>
                                        <td>
                                            <div className="trainer-speciality-list">
                                                {trainer.specialities?.map(item => (
                                                    <span key={item}>
                                                        {item === "Others"
                                                            ? trainer.customSpeciality || "Others"
                                                            : item}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td>
                                            ₹{Number(trainer.monthlySalary || 0).toLocaleString("en-IN")}
                                        </td>
                                        <td>{formatDate(trainer.joiningDate)}</td>
                                        <td>
                                            <span className={`trainer-status ${trainer.status}`}>
                                                {trainer.status}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="trainer-actions">
                                                <button
                                                    title="Edit trainer"
                                                    onClick={() => openEdit(trainer)}
                                                >
                                                    <Pencil size={15} />
                                                </button>
                                                <button
                                                    title={
                                                        trainer.status === "active"
                                                            ? "Deactivate trainer"
                                                            : "Activate trainer"
                                                    }
                                                    onClick={() => changeStatus(trainer)}
                                                >
                                                    <Power size={15} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            <TrainerModal
                open={modalOpen}
                onClose={() => !saving && setModalOpen(false)}
                onSave={saveTrainer}
                saving={saving}
                trainer={selectedTrainer}
            />
        </>
    );
}
export function GymAttendance() {
    return (
        <>
            <PageHeader title="Attendance" description="Track daily gym attendance." />
            <EmptyModule
                icon={CalendarCheck}
                title="Attendance Management"
                description="Member attendance records and daily tracking will appear here."
            />
        </>
    );
}
export function GymPayments() {
    return (
        <>
            <PageHeader title="Payments" description="Track member payments and collections." />
            <EmptyModule
                icon={CreditCard}
                title="Payment Management"
                description="View payment records, pending payments and transactions."
            />
        </>
    );
}
export function GymFinances() {
    return (
        <>
            <PageHeader title="Finances" description="Manage your gym income and expenses." />
            <EmptyModule
                icon={Wallet}
                title="Gym Finances"
                description="Track revenue, expenses and financial summaries."
            />
        </>
    );
}
export function GymPlans() {
    return (
        <>
            <PageHeader title="Your Plans" description="Create and manage membership plans." />
            <EmptyModule
                icon={NotebookTabs}
                title="Membership Plans"
                description="Manage monthly, quarterly, half-yearly and annual plans."
            />
        </>
    );
}
export function GymReports() {
    return (
        <>
            <PageHeader title="Reports" description="Review your gym's performance." />
            <EmptyModule
                icon={ChartNoAxesCombined}
                title="Gym Reports"
                description="Membership, attendance and financial reports will appear here."
            />
        </>
    );
}
export function GymSettings() {
    return (
        <>
            <PageHeader title="Gym Settings" description="Manage your gym information." />
            <EmptyModule
                icon={Settings}
                title="Gym Profile & Settings"
                description="Update gym details, contact information and preferences."
            />
        </>
    );
}
