import React, { useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LayoutDashboard, Package, ShoppingBag, Tag, LogOut, ArrowUpRight } from "lucide-react";
import { LOGO_URL } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const NavItem = ({ to, icon: Icon, label, testid }) => (
  <NavLink
    to={to}
    end={to === "/admin"}
    data-testid={testid}
    className={({ isActive }) =>
      `flex items-center gap-3 px-4 py-3 rounded-md font-grotesk text-sm transition-colors ${
        isActive ? "bg-[#c63a2e] text-[#efe5d0]" : "text-[#efe5d0]/70 hover:bg-[#efe5d0]/10"
      }`
    }
  >
    <Icon size={16} /> {label}
  </NavLink>
);

const AdminLayout = () => {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate("/admin/login");
    } else if (user.role !== "admin") {
      navigate("/");
    }
  }, [user, loading, navigate]);

  if (loading || !user || user.role !== "admin") return null;

  return (
    <div className="min-h-screen bg-[#efe5d0] text-[#1a1918] flex" data-testid="admin-layout">
      <aside className="w-64 bg-[#1a1918] text-[#efe5d0] fixed h-screen flex flex-col p-6">
        <div className="flex items-center gap-3 mb-10">
          <img src={LOGO_URL} alt="" className="w-9 h-9 rounded-full object-cover" />
          <div>
            <div className="font-serif-display text-xl leading-none">White Owlz</div>
            <div className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.3em] text-[#efe5d0]/60">Admin</div>
          </div>
        </div>
        <nav className="space-y-1 flex-1">
          <NavItem to="/admin" icon={LayoutDashboard} label="Dashboard" testid="admin-nav-dashboard" />
          <NavItem to="/admin/products" icon={Package} label="Products" testid="admin-nav-products" />
          <NavItem to="/admin/orders" icon={ShoppingBag} label="Orders" testid="admin-nav-orders" />
          <NavItem to="/admin/coupons" icon={Tag} label="Coupons" testid="admin-nav-coupons" />
        </nav>
        <div className="space-y-2 pt-4 border-t border-[#efe5d0]/10">
          <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3 rounded-md font-grotesk text-sm text-[#efe5d0]/70 hover:bg-[#efe5d0]/10">
            <ArrowUpRight size={16} /> View store
          </a>
          <button onClick={() => { logout(); navigate("/admin/login"); }} data-testid="admin-logout" className="w-full flex items-center gap-3 px-4 py-3 rounded-md font-grotesk text-sm text-[#efe5d0]/70 hover:bg-[#efe5d0]/10">
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <main className="ml-64 flex-1 min-h-screen p-10">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
