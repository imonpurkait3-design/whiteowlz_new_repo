import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Package, ShoppingBag, Users, IndianRupee } from "lucide-react";
import api from "../../lib/api";

const StatCard = ({ label, value, icon: Icon, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay }}
    className="bg-white/60 backdrop-blur border border-[#1a1918]/10 p-6 rounded-lg"
  >
    <div className="flex items-center justify-between mb-4">
      <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d]">{label}</div>
      <Icon size={16} className="text-[#c63a2e]" />
    </div>
    <div className="font-serif-display text-4xl">{value}</div>
  </motion.div>
);

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/admin/stats");
        setStats(data);
      } catch {
        // noop
      }
    })();
  }, []);

  return (
    <div data-testid="admin-dashboard">
      <div className="mb-10">
        <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">
          — Overview
        </div>
        <h1 className="font-serif-display text-5xl leading-[0.95]">
          Dashboard.
        </h1>
      </div>

      <div className="grid md:grid-cols-4 gap-4 mb-10">
        <StatCard label="Products" value={stats?.products ?? "—"} icon={Package} delay={0} />
        <StatCard label="Orders" value={stats?.orders ?? "—"} icon={ShoppingBag} delay={0.1} />
        <StatCard label="Customers" value={stats?.customers ?? "—"} icon={Users} delay={0.2} />
        <StatCard label="Revenue" value={stats ? `₹${stats.revenue.toFixed(0)}` : "—"} icon={IndianRupee} delay={0.3} />
      </div>

      <div className="bg-white/60 backdrop-blur border border-[#1a1918]/10 rounded-lg p-6">
        <h2 className="font-serif-display text-2xl mb-6">Recent orders</h2>
        {!stats || stats.recent_orders.length === 0 ? (
          <p className="font-grotesk text-sm text-[#5c564d]">No orders yet.</p>
        ) : (
          <table className="w-full text-sm font-grotesk">
            <thead className="text-left font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d]">
              <tr className="border-b border-[#1a1918]/10">
                <th className="pb-3">Order</th>
                <th className="pb-3">Customer</th>
                <th className="pb-3">Payment</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent_orders.map((o) => (
                <tr key={o.id} className="border-b border-[#1a1918]/5">
                  <td className="py-3 font-mono-owlz text-xs">#{o.id.slice(0, 8).toUpperCase()}</td>
                  <td className="py-3">{o.shipping_info?.name}</td>
                  <td className="py-3 capitalize">{o.payment_method} · {o.payment_status}</td>
                  <td className="py-3">
                    <span className="inline-block px-2 py-1 rounded-full text-[0.6rem] font-mono-owlz uppercase tracking-[0.25em] bg-[#f5efe6] border border-[#1a1918]/10">
                      {o.status}
                    </span>
                  </td>
                  <td className="py-3 text-right tabular-nums">₹{o.total.toFixed(0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
