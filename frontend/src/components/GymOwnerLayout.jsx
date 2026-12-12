
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  CreditCard,
  Users,
  Wallet,
  Dumbbell,
  CalendarCheck,
  NotebookTabs,
  ChartNoAxesCombined,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight
} from "lucide-react";

import {
  NavLink,
  Outlet,
  useNavigate
} from "react-router-dom";

import api from "../services/api";
import "../styles/GymOwnerLayout.css";

const menuGroups = [
  {
    title: "MAIN MENU",
    items: [
      { label: "Overview", path: "/gym/dashboard", icon: LayoutDashboard }
    ]
  },
  {
    title: "MANAGEMENT",
    items: [
      { label: "Members", path: "/gym/members", icon: Users },
      { label: "Trainers", path: "/gym/trainers", icon: Dumbbell },
      { label: "Attendance", path: "/gym/attendance", icon: CalendarCheck }
    ]
  },
  {
    title: "FINANCE",
    items: [
      { label: "Payments", path: "/gym/payments", icon: CreditCard },
      { label: "Finances", path: "/gym/finances", icon: Wallet }
    ]
  },
  {
    title: "GYM SETTINGS",
    items: [
      { label: "Your Plans", path: "/gym/plans", icon: NotebookTabs },
      { label: "Reports", path: "/gym/reports", icon: ChartNoAxesCombined },
      { label: "Gym Settings", path: "/gym/settings", icon: Settings }
    ]
  }
];

export default function GymOwnerLayout() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;

    const getUser = async () => {
      try {
        const { data } = await api.get("/auth/me");

        if (!active) return;

        if (data.user?.role !== "gym_owner") {
          navigate("/login", { replace: true });
          return;
        }

        setUser(data.user);
      } catch {
        navigate("/login", { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    };

    getUser();

    return () => {
      active = false;
    };
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      navigate("/login", { replace: true });
    }
  };

  if (loading) {
    return (
      <div className="gym-loading">
        <div className="gym-loader"></div>
        <p>Preparing your dashboard...</p>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className={`gym-dashboard ${collapsed ? "sidebar-collapsed" : ""}`}>

      {mobileOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`gym-sidebar ${mobileOpen ? "mobile-open" : ""}`}>

        <div className="sidebar-brand">
          <img src="/KL_LOGO.png" alt="Kaumodaki Lifts" />

          {!collapsed && (
            <div className="sidebar-brand-name">
              <strong>KAUMODAKI</strong>
              <span>LIFTS</span>
            </div>
          )}

          <button
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-menu">
          {menuGroups.map((group) => (
            <div className="menu-group" key={group.title}>

              {!collapsed && (
                <p className="menu-heading">{group.title}</p>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/gym/dashboard"}
                    title={collapsed ? item.label : ""}
                    className={({ isActive }) =>
                      `sidebar-link ${isActive ? "active" : ""}`
                    }
                    onClick={() => setMobileOpen(false)}
                  >
                    <Icon size={19} strokeWidth={1.8} />
                    {!collapsed && <span>{item.label}</span>}
                  </NavLink>
                );
              })}

            </div>
          ))}
        </div>

        <div className="sidebar-bottom">

          <div className="sidebar-user">
            <div className="user-avatar">
              {user.name?.charAt(0)?.toUpperCase() || "G"}
            </div>

            {!collapsed && (
              <div className="user-details">
                <strong>{user.name}</strong>
                <span>GYM OWNER</span>
              </div>
            )}
          </div>

          <button className="logout-button" onClick={handleLogout}>
            <LogOut size={18} />
            {!collapsed && <span>Logout</span>}
          </button>

        </div>

        <button
          className="sidebar-collapse"
          onClick={() => setCollapsed(!collapsed)}
          aria-label="Toggle sidebar"
        >
          {collapsed
            ? <ChevronRight size={17} />
            : <ChevronLeft size={17} />
          }
        </button>

      </aside>

      <main className="gym-main">

        <header className="gym-topbar">
          <button
            className="mobile-menu-button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open sidebar"
          >
            <Menu size={22} />
          </button>

          <div className="topbar-welcome">
            <span>GYM MANAGEMENT</span>
            <strong>Welcome, {user.name}</strong>
          </div>

          <div className="topbar-profile">
            <div className="user-avatar">
              {user.name?.charAt(0)?.toUpperCase() || "G"}
            </div>
          </div>
        </header>

        <section className="gym-content">
          <Outlet context={{ user }} />
        </section>

      </main>

    </div>
  );
}
