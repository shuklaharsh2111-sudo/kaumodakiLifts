
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowLeft,
  Mail,
  Phone,
  User,
  Building2,
  LockKeyhole,
  ShieldCheck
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
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState("details");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [verificationToken, setVerificationToken] = useState("");

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setTimeout(() => setResendSeconds(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const sendOtp = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      await api.post("/auth/send-otp", { email: form.email });
      setStep("otp");
      setResendSeconds(60);
      setSuccess("Verification code sent to your email.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      await api.post("/auth/send-otp", { email: form.email });
      setResendSeconds(60);
      setSuccess("A new verification code has been sent.");
      setOtp("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to resend OTP.");
    } finally {
      setLoading(false);
    }
  };

  const verifyAndRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      let token = verificationToken;

      if (!token) {
        const verifyResponse = await api.post("/auth/verify-otp", {
          email: form.email,
          otp
        });
        token = verifyResponse.data.verificationToken;
        setVerificationToken(token);
      }

      await api.post("/auth/register", {
        ...form,
        verificationToken: token
      });

      navigate("/gym/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const goBack = () => {
    setStep("details");
    setOtp("");
    setError("");
    setSuccess("");
    setVerificationToken("");
  };

  return (
    <main className="auth-page">
      <section className="auth-card register-card">
        <div className="auth-heading">
          <h1>{step === "details" ? "Register Your Gym." : "Verify Your Email."}</h1>
          <p>{step === "details" ? "Create your gym account." : `Enter the 6-digit code sent to ${form.email}.`}</p>
        </div>

        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        {step === "details" ? (
          <form onSubmit={sendOtp} className="auth-form">
            <label htmlFor="gymName">Gym Name</label>
            <div className="input-wrap">
              <Building2 size={17} />
              <input id="gymName" type="text" name="gymName" placeholder="Enter your gym name" value={form.gymName} onChange={update} required />
            </div>

            <label htmlFor="ownerName">Owner Name</label>
            <div className="input-wrap">
              <User size={17} />
              <input id="ownerName" type="text" name="ownerName" placeholder="Enter owner's full name" value={form.ownerName} onChange={update} required />
            </div>

            <label htmlFor="email">Email Address</label>
            <div className="input-wrap">
              <Mail size={17} />
              <input id="email" type="email" name="email" placeholder="Enter your email address" value={form.email} onChange={update} required />
            </div>

            <label htmlFor="phone">Phone Number</label>
            <div className="input-wrap">
              <Phone size={17} />
              <input id="phone" type="tel" name="phone" placeholder="Enter your phone number" value={form.phone} onChange={update} required />
            </div>

            <label htmlFor="password">Password</label>
            <div className="input-wrap">
              <LockKeyhole size={17} />
              <input id="password" type="password" name="password" placeholder="Create a password (minimum 8 characters)" value={form.password} onChange={update} minLength={8} required />
            </div>

            <button type="submit" className="primary-btn" disabled={loading}>
              {loading ? "Sending OTP..." : "Send Verification OTP"}
              {!loading && <ArrowRight size={17} />}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyAndRegister} className="auth-form">
            <label htmlFor="otp">Email Verification Code</label>
            <div className="input-wrap">
              <ShieldCheck size={17} />
              <input id="otp" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter 6-digit OTP" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} required />
            </div>

            <button type="submit" className="primary-btn" disabled={loading || (!verificationToken && otp.length !== 6)}>
              {loading ? "Verifying..." : "Verify & Create Account"}
              {!loading && <ArrowRight size={17} />}
            </button>

            <button type="button" className="auth-secondary-btn" onClick={resendOtp} disabled={loading || resendSeconds > 0}>
              {resendSeconds > 0 ? `Resend OTP in ${resendSeconds}s` : "Resend OTP"}
            </button>

            <button type="button" className="auth-secondary-btn" onClick={goBack} disabled={loading}>
              <ArrowLeft size={15} /> Change Registration Details
            </button>
          </form>
        )}

        <p className="auth-footer">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
