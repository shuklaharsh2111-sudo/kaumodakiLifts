
import { useEffect, useState } from "react";
import {
  Users,
  Plus,
  Search,
  X,
  Pencil,
  UserRound,
  Mail,
  Phone,
  CalendarDays,
  IndianRupee,
  Dumbbell,
  UserCheck,
  UserX
} from "lucide-react";

import api from "../../services/api";

const SPECIALITIES = [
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

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const dateString = (value) => {
  if (!value) return today();
  return new Date(value).toISOString().slice(0, 10);
};

const formatDate = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  });
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value || 0);

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  specialities: [],
  customSpeciality: "",
  monthlySalary: "",
  joiningDate: today()
};

function TrainerModal({ open, onClose, onSave, saving, trainer }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    setForm(
      trainer
        ? {
            name: trainer.name || "",
            email: trainer.email || "",
            phone: trainer.phone || "",
            specialities: trainer.specialities || [],
            customSpeciality: trainer.customSpeciality || "",
            monthlySalary: String(trainer.monthlySalary ?? ""),
            joiningDate: dateString(trainer.joiningDate)
          }
        : { ...emptyForm, joiningDate: today() }
    );

    setError("");
  }, [open, trainer]);

  if (!open) return null;

  const update = (e) => {
    setForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value
    }));
  };

  const toggleSpeciality = (speciality) => {
    setForm((previous) => {
      const selected = previous.specialities.includes(speciality);

      return {
        ...previous,
        specialities: selected
          ? previous.specialities.filter((item) => item !== speciality)
          : [...previous.specialities, speciality],
        customSpeciality:
          speciality === "Others" && selected
            ? ""
            : previous.customSpeciality
      };
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.specialities.length) {
      setError("Select at least one speciality.");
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

    if (result?.error) setError(result.error);
  };

  return (
    <div className="trainer-modal-overlay" onMouseDown={onClose}>
      <section
        className="trainer-modal"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="trainer-modal-header">
          <div>
            <span className="gym-eyebrow">KAUMODAKI LIFTS</span>
            <h2>{trainer ? "Edit Trainer" : "Add New Trainer"}</h2>
            <p>Enter trainer details and professional information.</p>
          </div>

          <button type="button" onClick={onClose} disabled={saving}>
            <X size={20} />
          </button>
        </header>

        <form onSubmit={submit}>
          <div className="trainer-form-grid">
            <div className="trainer-field full">
              <label>Full Name *</label>
              <div className="trainer-input">
                <UserRound size={17} />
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
                  placeholder="trainer@email.com"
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
          </div>

          <div className="trainer-field">
            <label>Speciality *</label>
            <p>Select all applicable specialities.</p>

            <div className="trainer-speciality-options">
              {SPECIALITIES.map((item) => (
                <label
                  key={item}
                  className={
                    form.specialities.includes(item) ? "selected" : ""
                  }
                >
                  <input
                    type="checkbox"
                    checked={form.specialities.includes(item)}
                    onChange={() => toggleSpeciality(item)}
                  />
                  {item}
                </label>
              ))}
            </div>
          </div>

          {form.specialities.includes("Others") && (
            <div className="trainer-field">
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

          <div className="trainer-form-grid">
            <div className="trainer-field">
              <label>Monthly Salary (₹) *</label>
              <div className="trainer-input">
                <IndianRupee size={17} />
                <input
                  type="number"
                  name="monthlySalary"
                  min="0"
                  step="1"
                  value={form.monthlySalary}
                  onChange={update}
                  placeholder="e.g. 15000"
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

          {error && <div className="trainer-error">{error}</div>}

          <footer className="trainer-modal-actions">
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
              {saving ? "Please wait..." : trainer ? "Save Changes" : "Add Trainer"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export default function GymTrainers() {
  const [trainers, setTrainers] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTrainer, setSelectedTrainer] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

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
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load trainers."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchTrainers, 300);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  const saveTrainer = async (form) => {
    try {
      setSaving(true);

      const payload = {
        ...form,
        monthlySalary: Number(form.monthlySalary)
      };

      if (selectedTrainer) {
        await api.patch(`/trainers/${selectedTrainer._id}`, payload);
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
    } catch (err) {
      return {
        error:
          err.response?.data?.message || "Unable to save trainer."
      };
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (trainer) => {
    const nextStatus =
      trainer.status === "active" ? "inactive" : "active";

    try {
      await api.patch(`/trainers/${trainer._id}/status`, {
        status: nextStatus
      });

      setNotice(
        nextStatus === "active"
          ? "Trainer activated successfully."
          : "Trainer deactivated successfully."
      );

      await fetchTrainers();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update trainer status."
      );
    }
  };

  const activeCount = trainers.filter(
    (item) => item.status === "active"
  ).length;

  const inactiveCount = trainers.filter(
    (item) => item.status === "inactive"
  ).length;

  const totalSalary = trainers
    .filter((item) => item.status === "active")
    .reduce((sum, item) => sum + Number(item.monthlySalary || 0), 0);

  const openAdd = () => {
    setSelectedTrainer(null);
    setModalOpen(true);
    setNotice("");
    setError("");
  };

  const openEdit = (trainer) => {
    setSelectedTrainer(trainer);
    setModalOpen(true);
    setNotice("");
    setError("");
  };

  return (
    <>
      <div className="trainers-page-heading">
        <div>
          <span className="gym-eyebrow">KAUMODAKI LIFTS</span>
          <h1>Trainers</h1>
          <p>Manage your gym trainers and their professional details.</p>
        </div>

        <button className="add-trainer-btn" onClick={openAdd}>
          <Plus size={18} />
          Add Trainer
        </button>
      </div>

      {notice && (
        <div className="trainer-notice">
          {notice}
          <button onClick={() => setNotice("")}><X size={15} /></button>
        </div>
      )}

      {error && <div className="trainer-error">{error}</div>}

      <div className="trainer-summary-grid">
        <div className="trainer-summary-card">
          <Users size={19} />
          <span>Total Trainers</span>
          <strong>{trainers.length}</strong>
        </div>

        <div className="trainer-summary-card">
          <UserCheck size={19} />
          <span>Active Trainers</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="trainer-summary-card">
          <UserX size={19} />
          <span>Inactive Trainers</span>
          <strong>{inactiveCount}</strong>
        </div>

        <div className="trainer-summary-card">
          <IndianRupee size={19} />
          <span>Active Monthly Salary</span>
          <strong>{money(totalSalary)}</strong>
        </div>
      </div>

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
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search trainers..."
              />
              {search && (
                <button onClick={() => setSearch("")}>
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Trainers</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="trainers-empty">Loading trainers...</div>
        ) : trainers.length === 0 ? (
          <div className="trainers-empty">
            <Dumbbell size={35} />
            <h3>No trainers found</h3>
            <p>
              {search || statusFilter !== "all"
                ? "Try changing your search or filter."
                : "Add your first gym trainer to get started."}
            </p>
            {!search && statusFilter === "all" && (
              <button className="add-trainer-btn" onClick={openAdd}>
                <Plus size={17} /> Add First Trainer
              </button>
            )}
          </div>
        ) : (
          <div className="trainers-table-scroll">
            <table className="trainers-table">
              <thead>
                <tr>
                  <th>Trainer</th>
                  <th>Speciality</th>
                  <th>Monthly Salary</th>
                  <th>Joining Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {trainers.map((trainer) => (
                  <tr key={trainer._id}>
                    <td>
                      <div className="trainer-name-cell">
                        <div className="trainer-avatar">
                          {trainer.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <strong>{trainer.name}</strong>
                          <span>{trainer.email}</span>
                          <span>{trainer.phone}</span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="trainer-speciality-list">
                        {trainer.specialities.map((item) => (
                          <span key={item}>
                            {item === "Others"
                              ? trainer.customSpeciality
                              : item}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td>{money(trainer.monthlySalary)}</td>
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
                          onClick={() => toggleStatus(trainer)}
                        >
                          {trainer.status === "active"
                            ? <UserX size={15} />
                            : <UserCheck size={15} />}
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
