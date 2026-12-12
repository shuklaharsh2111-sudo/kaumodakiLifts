
import { Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { Dumbbell } from "lucide-react";
import GymOwnerLayout from "./components/GymOwnerLayout";

import { GymOverview, GymMembers, GymTrainers, GymAttendance, GymPayments, GymFinances, GymPlans, GymReports, GymSettings } from "./pages/gym/GymOwnerPages";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ThemeToggle from "./components/ThemeToggle";

export default function App() {
  const location = useLocation();

  const isGymRoute = location.pathname.startsWith("/gym");

  return (
    <>
      {!isGymRoute && (
        <header className="minimal-header">
          <Link to="/login" className="brand">
            <span className="brand-icon">
              <img src="/KL_LOGO.png" alt="Kaumodaki Lifts" />
            </span>

            <span className="brand-name">
              KAUMODAKI
              <small>LIFTS</small>
            </span>
          </Link>

          <ThemeToggle />
        </header>
      )}

      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/admin/dashboard" element={<Dashboard />} />
        <Route path="/gym" element={<GymOwnerLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<GymOverview />} />
          <Route path="members" element={<GymMembers />} />
          <Route path="trainers" element={<GymTrainers />} />
          <Route path="attendance" element={<GymAttendance />} />
          <Route path="payments" element={<GymPayments />} />
          <Route path="finances" element={<GymFinances />} />
          <Route path="plans" element={<GymPlans />} />
          <Route path="reports" element={<GymReports />} />
          <Route path="settings" element={<GymSettings />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </>
  );
}

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import api from "./services/api";

function Dashboard() {
  const [user, setUser] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/auth/me")
      .then(res => {
        const currentUser = res.data.user;
        setUser(currentUser);
        if (currentUser.role === "admin") {
          navigate("/admin/dashboard", { replace: true });
        } else {
          navigate("/gym/dashboard", { replace: true });
        }
      })
      .catch(() => navigate("/login", { replace: true }));
  }, [navigate]);

  const logout = async () => {
    await api.post("/auth/logout");
    navigate("/login");
  };

  if (!user) return <div className="loading">Loading...</div>;

  return (
    <main className="dashboard-placeholder">
      <span className="eyebrow">KAUMODAKI LIFTS</span>
      <h1>Welcome, {user.name}</h1>
      <p>Your dashboard is ready.</p>
      <button className="primary-btn" onClick={logout}>
        <LogOut size={17} /> Logout
      </button>
    </main>
  );
}
