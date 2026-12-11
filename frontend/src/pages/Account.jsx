import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import OrderTimeline from "../components/OrderTimeline";
import OrderReviewForm from "../components/OrderReviewForm";

const Account = () => {
  const { user, logout, loading } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    if (!loading && !user) navigate("/login");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const { data } = await api.get("/orders");
        setOrders(data);
      } finally {
        setBusy(false);
      }
    })();
  }, [user]);

  if (loading || !user) return null;

  return (
    <div className="pt-32 pb-24" data-testid="account-page">
      <div className="max-w-[1400px] mx-auto px-6 md:px-10">
        <div className="flex items-end justify-between flex-wrap gap-6 mb-14">
          <div>
            <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
              — Your nest
            </div>
            <h1 className="font-serif-display text-6xl md:text-8xl leading-[0.9]">
              Hi, <span className="italic text-[#c63a2e]">{user.name?.split(" ")[0]}.</span>
            </h1>
          </div>
          <button
            onClick={() => {
              logout();
              navigate("/");
            }}
            data-testid="account-logout"
            className="btn-ghost"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>

        <div className="grid md:grid-cols-[300px_1fr] gap-14">
          <aside className="space-y-2 font-grotesk text-sm">
            <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#5c564d] mb-4">Menu</div>
            <Link to="/account" className="block kinetic-link">Orders</Link>
            <Link to="/wishlist" className="block kinetic-link">Wishlist</Link>
            <Link to="/shop/men" className="block kinetic-link">Keep shopping</Link>
          </aside>
          <section>
            <h2 className="font-serif-display text-3xl mb-6">Recent orders</h2>
            {busy ? (
              <div className="animate-pulse space-y-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-[#1a1918]/5" />)}
              </div>
            ) : orders.length === 0 ? (
              <div className="py-16 border border-dashed border-[#1a1918]/20 text-center">
                <p className="font-serif-display text-3xl mb-2">No flights yet.</p>
                <p className="font-grotesk text-[#5c564d]">Your orders will nest here once you check out.</p>
              </div>
            ) : (
              <div className="divide-y divide-[#1a1918]/10 border-y border-[#1a1918]/10">
                {orders.map((o) => (
                  <div key={o.id} className="py-6" data-testid={`order-row-${o.id}`}>
                    <div className="grid md:grid-cols-[1fr_auto_auto_auto] gap-4 items-center">
                      <div>
                        <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d]">
                          Order #{o.order_number ? String(o.order_number).padStart(6, "0") : o.id.slice(0, 8).toUpperCase()}
                        </div>
                        <div className="font-serif-display text-2xl">
                          {o.items.length} {o.items.length === 1 ? "piece" : "pieces"}
                        </div>
                      </div>
                      <div className="font-mono-owlz text-xs uppercase tracking-[0.2em] text-[#5c564d]">
                        {new Date(o.created_at).toLocaleDateString()}
                      </div>
                      <div>
                        <span className="inline-block px-3 py-1 rounded-full text-[0.65rem] font-mono-owlz uppercase tracking-[0.25em] bg-[#f5efe6] border border-[#1a1918]/15">
                          {o.status}
                        </span>
                      </div>
                      <div className="font-serif-display italic text-2xl text-[#c63a2e] text-right tabular-nums">
                        ₹{o.total.toFixed(0)}
                      </div>
                    </div>
                    <OrderTimeline timeline={o.timeline} testid={`order-timeline-${o.id}`} />
                    {["delivered", "completed"].includes((o.status || "").toLowerCase()) && (
                      <div className="mt-5 pt-4 border-t border-dashed border-[#1a1918]/15" data-testid={`order-review-section-${o.id}`}>
                        <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#c63a2e] mb-3">
                          — Give review · {o.items.length === 1 ? "your piece" : "your pieces"}
                        </div>
                        <div className="space-y-4">
                          {o.items.map((it, i) => (
                            <div key={i} className="flex items-start justify-between gap-4 flex-wrap">
                              <div className="min-w-0">
                                <div className="font-grotesk text-sm">{it.name}</div>
                                {it.size && <div className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.25em] text-[#5c564d] mt-0.5">{it.size}</div>}
                              </div>
                              <OrderReviewForm item={it} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default Account;
