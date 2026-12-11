import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Tag, X } from "lucide-react";
import api from "../lib/api";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

const Field = ({ label, ...props }) => (
  <label className="block">
    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">
      {label}
    </div>
    <input
      {...props}
      className="w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-3 font-grotesk"
    />
  </label>
);

const Checkout = () => {
  const { items, totals, clear } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [method, setMethod] = useState("cod");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    shipping_name: user?.name || "",
    shipping_email: user?.email || "",
    shipping_phone: "",
    shipping_address: "",
    shipping_city: "",
    shipping_state: "",
    shipping_zip: "",
    shipping_country: "India",
    notes: "",
  });

  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      shipping_name: prev.shipping_name || user.name || "",
      shipping_email: prev.shipping_email || user.email || "",
    }));
  }, [user]);

  const discount = coupon ? Math.min(coupon.discount, totals.subtotal) : 0;
  const dsub = Math.round((totals.subtotal - discount) * 100) / 100;
  const shipping = dsub >= 999 ? 0 : 79;
  const tax = Math.round(dsub * 0.05 * 100) / 100;
  const grandTotal = Math.round((dsub + shipping + tax) * 100) / 100;

  const applyCoupon = async () => {
    if (!couponInput.trim()) return;
    setApplying(true);
    try {
      const { data } = await api.post("/coupons/validate", {
        code: couponInput.trim(),
        subtotal: totals.subtotal,
      });
      setCoupon(data);
      toast.success(`Code ${data.code} applied — ₹${data.discount.toFixed(0)} off`);
    } catch (err) {
      setCoupon(null);
      const msg = err.response?.data?.detail;
      toast.error(typeof msg === "string" ? msg : "Invalid code");
    } finally {
      setApplying(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (items.length === 0) {
      toast.error("Your bag is empty");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        payment_method: method,
        coupon_code: coupon?.code || null,
        items: items.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
          size: i.size || null,
          color: i.color || null,
        })),
      };
      const { data } = await api.post("/orders", payload);
      if (method === "stripe" && data.checkout_url) {
        clear();
        window.location.href = data.checkout_url;
        return;
      }
      clear();
      toast.success("Order placed!");
      navigate(`/order/success?order_id=${data.order_id}`);
    } catch (err) {
      const msg = err.response?.data?.detail || err.message;
      toast.error(typeof msg === "string" ? msg : "Could not place order");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-32 md:pt-36 pb-24" data-testid="checkout-page">
      <div className="max-w-[1400px] mx-auto px-6 md:px-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-14"
        >
          <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
            — Final steps
          </div>
          <h1 className="font-serif-display text-6xl md:text-8xl leading-[0.9]">
            Ship it <span className="italic text-[#c63a2e]">home.</span>
          </h1>
        </motion.div>

        <form onSubmit={submit} className="grid md:grid-cols-[1.4fr_1fr] gap-14">
          <div className="space-y-10">
            <section>
              <h2 className="font-serif-display text-3xl mb-6">Where do we send it?</h2>
              <div className="grid md:grid-cols-2 gap-6">
                <Field label="Full name" data-testid="ck-name" required value={form.shipping_name} onChange={(e) => setForm({ ...form, shipping_name: e.target.value })} />
                <Field label="Email" data-testid="ck-email" type="email" required value={form.shipping_email} onChange={(e) => setForm({ ...form, shipping_email: e.target.value })} />
                <Field label="Phone" data-testid="ck-phone" required value={form.shipping_phone} onChange={(e) => setForm({ ...form, shipping_phone: e.target.value })} />
                <Field label="Country" data-testid="ck-country" value={form.shipping_country} onChange={(e) => setForm({ ...form, shipping_country: e.target.value })} />
                <div className="md:col-span-2">
                  <Field label="Street address" data-testid="ck-address" required value={form.shipping_address} onChange={(e) => setForm({ ...form, shipping_address: e.target.value })} />
                </div>
                <Field label="City" data-testid="ck-city" required value={form.shipping_city} onChange={(e) => setForm({ ...form, shipping_city: e.target.value })} />
                <Field label="State" data-testid="ck-state" value={form.shipping_state} onChange={(e) => setForm({ ...form, shipping_state: e.target.value })} />
                <Field label="Zip code" data-testid="ck-zip" required value={form.shipping_zip} onChange={(e) => setForm({ ...form, shipping_zip: e.target.value })} />
              </div>
            </section>

            <section>
              <h2 className="font-serif-display text-3xl mb-6">How will you pay?</h2>
              <div className="grid md:grid-cols-2 gap-4" data-testid="ck-payment-methods">
                {[
                  { v: "cod", label: "Cash on Delivery", desc: "Pay when it lands at your door." },
                  { v: "stripe", label: "Card / Online", desc: "Secure checkout · Stripe. Test card: 4242 4242 4242 4242." },
                ].map((m) => (
                  <label
                    key={m.v}
                    data-testid={`ck-pay-${m.v}`}
                    className={`border p-6 cursor-pointer transition-colors ${
                      method === m.v ? "border-[#c63a2e] bg-[#f5efe6]" : "border-[#1a1918]/20 hover:border-[#1a1918]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="pay"
                      className="hidden"
                      checked={method === m.v}
                      onChange={() => setMethod(m.v)}
                    />
                    <div className="font-serif-display text-2xl mb-1">{m.label}</div>
                    <p className="font-grotesk text-sm text-[#5c564d]">{m.desc}</p>
                  </label>
                ))}
              </div>
            </section>
          </div>

          {/* Summary */}
          <aside className="bg-[#f5efe6] p-8 md:sticky md:top-28 self-start">
            <h3 className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-6">
              — Your bag
            </h3>
            <div className="space-y-4 max-h-64 overflow-y-auto pr-2">
              {items.map((it, i) => (
                <div key={i} className="flex gap-3 items-start">
                  <div className="w-14 h-16 bg-[#efe5d0] overflow-hidden shrink-0">
                    {it.image && <img src={it.image} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-grotesk text-sm truncate">{it.name}</p>
                    <p className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.25em] text-[#5c564d]">
                      {[it.size, it.color].filter(Boolean).join(" · ")} · x{it.quantity}
                    </p>
                  </div>
                  <div className="font-mono-owlz text-sm tabular-nums">
                    ₹{(it.price * it.quantity).toFixed(0)}
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-[#1a1918]/15 mt-6 pt-6">
              {coupon ? (
                <div
                  className="flex items-center justify-between bg-[#efe5d0] border border-[#c63a2e]/40 px-4 py-3 mb-5"
                  data-testid="ck-coupon-applied"
                >
                  <span className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.25em] text-[#c63a2e] flex items-center gap-2">
                    <Tag size={13} /> {coupon.code}
                  </span>
                  <button
                    type="button"
                    data-testid="ck-coupon-remove"
                    onClick={() => { setCoupon(null); setCouponInput(""); }}
                    aria-label="Remove code"
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2 mb-5">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="PROMO CODE"
                    data-testid="ck-coupon-input"
                    className="flex-1 bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-2 font-mono-owlz text-xs tracking-[0.25em] uppercase"
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={applying || !couponInput.trim()}
                    data-testid="ck-coupon-apply"
                    className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.25em] border border-[#1a1918]/30 px-4 hover:bg-[#1a1918] hover:text-[#efe5d0] transition-colors disabled:opacity-40"
                  >
                    {applying ? "…" : "Apply"}
                  </button>
                </div>
              )}
              <div className="space-y-2 font-grotesk text-sm">
                <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">₹{totals.subtotal.toFixed(0)}</span></div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#c63a2e]" data-testid="ck-discount-line">
                    <span>Discount</span><span className="tabular-nums">−₹{discount.toFixed(0)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#5c564d]"><span>Shipping</span><span className="tabular-nums">{shipping === 0 ? "Free" : `₹${shipping}`}</span></div>
                <div className="flex justify-between text-[#5c564d]"><span>Tax</span><span className="tabular-nums">₹{tax.toFixed(0)}</span></div>
                <div className="flex justify-between font-serif-display text-2xl border-t border-[#1a1918]/15 pt-3 mt-3">
                  <span>Total</span><span className="tabular-nums" data-testid="ck-total">₹{grandTotal.toFixed(0)}</span>
                </div>
              </div>
            </div>
            <button
              disabled={submitting || items.length === 0}
              type="submit"
              data-testid="ck-place-order"
              className="btn-primary w-full justify-center mt-6 disabled:opacity-50"
            >
              {submitting ? "Placing…" : method === "stripe" ? "Pay with Card" : "Place Order"}
            </button>
            {!user && (
              <p className="mt-4 font-grotesk text-xs text-[#5c564d] text-center">
                Have an account? <Link className="underline" to="/login">Sign in</Link> to track orders.
              </p>
            )}
          </aside>
        </form>
      </div>
    </div>
  );
};

export default Checkout;
