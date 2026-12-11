import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Download } from "lucide-react";
import api, { API_BASE } from "../../lib/api";

const STATUSES = ["placed", "packed", "shipped", "delivered", "cancelled", "awaiting_payment", "payment_failed"];

const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);

  const load = async () => {
    setLoading(true);
    const { data } = await api.get("/orders");
    setOrders(data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/orders/${id}`, { status });
      toast.success("Status updated");
      load();
    } catch {
      toast.error("Could not update");
    }
  };

  const downloadExcel = async () => {
    const toastId = toast.loading("Preparing Excel…");
    try {
      const res = await api.get("/admin/orders/export.xlsx", { responseType: "blob" });
      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
      a.download = `whiteowlz-orders-${stamp}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Downloaded", { id: toastId });
    } catch {
      toast.error("Download failed", { id: toastId });
    }
  };

  return (
    <div
      data-testid="admin-orders-page"
      style={{ fontFamily: '"Times New Roman", Times, serif' }}
      className="text-[1.05rem] leading-relaxed"
    >
      <div className="mb-10 flex items-end justify-between gap-6 flex-wrap">
        <div>
          <div className="font-mono-owlz text-[0.72rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
            — Fulfilment
          </div>
          <h1 className="text-6xl font-bold">Orders.</h1>
        </div>
        <button
          onClick={downloadExcel}
          data-testid="admin-orders-download"
          className="btn-primary"
        >
          <Download size={16} /> Download Excel
        </button>
      </div>

      <div className="bg-white/60 backdrop-blur border border-[#1a1918]/10 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8">Loading…</div>
        ) : orders.length === 0 ? (
          <div className="p-16 text-center text-[#5c564d]">No orders yet.</div>
        ) : (
          <table
            className="w-full"
            style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: "1.05rem" }}
          >
            <thead className="text-left uppercase tracking-[0.15em] text-[0.85rem] font-bold text-[#5c564d] bg-[#f5efe6]">
              <tr>
                <th className="p-4">Order</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Payment</th>
                <th className="p-4">Status</th>
                <th className="p-4">Placed</th>
                <th className="p-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <React.Fragment key={o.id}>
                  <tr className="border-t border-[#1a1918]/5 cursor-pointer hover:bg-[#f5efe6]/40" onClick={() => setExpanded(expanded === o.id ? null : o.id)}>
                    <td className="p-4">#{o.order_number ? String(o.order_number).padStart(6, "0") : o.id.slice(0, 8).toUpperCase()}</td>
                    <td className="p-4">{o.shipping_info?.name} <span className="text-[#5c564d] text-[0.95rem]">· {o.shipping_info?.city}</span></td>
                    <td className="p-4 capitalize">{o.payment_method} · <span className={o.payment_status === "paid" ? "text-[#c63a2e]" : ""}>{o.payment_status}</span></td>
                    <td className="p-4" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={o.status}
                        onChange={(e) => updateStatus(o.id, e.target.value)}
                        data-testid={`admin-order-status-${o.id}`}
                        className="bg-transparent border border-[#1a1918]/15 rounded-full px-3 py-1.5"
                        style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: "0.95rem" }}
                      >
                        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="p-4 text-[#5c564d] whitespace-nowrap" data-testid={`admin-order-datetime-${o.id}`}>
                      <div>{new Date(o.created_at).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })}</div>
                      <div className="text-[0.85rem] text-[#8a8378]">{new Date(o.created_at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</div>
                    </td>
                    <td className="p-4 text-right tabular-nums">₹{o.total.toFixed(0)}</td>
                  </tr>
                  {expanded === o.id && (
                    <tr className="border-t border-[#1a1918]/5 bg-[#f5efe6]/50">
                      <td colSpan={6} className="p-6">
                        <div className="grid md:grid-cols-2 gap-6">
                          <div>
                            <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Items</div>
                            <ul className="space-y-1 text-sm">
                              {o.items.map((it, i) => (
                                <li key={i}>{it.quantity}× {it.name} {it.size ? `· ${it.size}` : ""} — ₹{(it.price * it.quantity).toFixed(0)}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="text-sm">
                            <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Ship to</div>
                            <div>{o.shipping_info?.name}</div>
                            <div>{o.shipping_info?.address}</div>
                            <div>{o.shipping_info?.city}, {o.shipping_info?.state} {o.shipping_info?.zip}</div>
                            <div>{o.shipping_info?.country}</div>
                            <div className="mt-2 text-[#5c564d]">{o.shipping_info?.email} · {o.shipping_info?.phone}</div>
                            {o.notes && <p className="mt-3 italic">"{o.notes}"</p>}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminOrders;
