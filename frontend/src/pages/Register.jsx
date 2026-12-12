
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Mail,
  Phone,
  User,
  Building2,
  LockKeyhole
} from "lucide-react";

import api from "../services/api";

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    gymName: "",
    ownerName: "",
    email: "",
    phone: "",
    password: ""
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await api.post("/auth/register", form);
      navigate("/gym/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card register-card">

        <div className="auth-heading">
          <h1>Register Your Gym.</h1>
          <p>Create your gym account.</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">

          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          <label htmlFor="gymName">Gym Name</label>

          <div className="input-wrap">
            <Building2 size={17} />

            <input
              id="gymName"
              type="text"
              name="gymName"
              placeholder="Enter your gym name"
              value={form.gymName}
              onChange={update}
              required
            />
          </div>

          <label htmlFor="ownerName">Owner Name</label>

          <div className="input-wrap">
            <User size={17} />

            <input
              id="ownerName"
              type="text"
              name="ownerName"
              placeholder="Enter owner's full name"
              value={form.ownerName}
              onChange={update}
              required
            />
          </div>

          <label htmlFor="email">Email Address</label>

          <div className="input-wrap">
            <Mail size={17} />

            <input
              id="email"
              type="email"
              name="email"
              placeholder="Enter your email address"
              value={form.email}
              onChange={update}
              required
            />
          </div>

          <label htmlFor="phone">Phone Number</label>

          <div className="input-wrap">
            <Phone size={17} />

            <input
              id="phone"
              type="tel"
              name="phone"
              placeholder="Enter your phone number"
              value={form.phone}
              onChange={update}
              required
            />
          </div>

          <label htmlFor="password">Password</label>

          <div className="input-wrap">
            <LockKeyhole size={17} />

            <input
              id="password"
              type="password"
              name="password"
              placeholder="Create a password (minimum 8 characters)"
              value={form.password}
              onChange={update}
              minLength={8}
              required
            />
          </div>

          <button
            type="submit"
            className="primary-btn"
            disabled={loading}
          >
            {loading ? "Creating Account..." : "Create Account"}
            {!loading && <ArrowRight size={17} />}
          </button>

        </form>

        <p className="auth-footer">
          Already registered?{" "}
          <Link to="/login">Sign in</Link>
        </p>

      </section>
    </main>
  );
}
