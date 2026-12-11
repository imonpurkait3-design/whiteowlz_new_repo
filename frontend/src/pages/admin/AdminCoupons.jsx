import React, { useEffect, useState } from "react";
import { Plus, Trash2, Tag } from "lucide-react";
import { toast } from "sonner";
import api from "../../lib/api";

const EMPTY = { code: "", type: "percent", value: "", min_order: "", max_uses: "" };

export default function AdminCoupons() {
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get("/coupons");
      setCoupons(data);
    } catch {
      toast.error("Could not load coupons");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/coupons", {
        code: form.code,
        type: form.type,
        value: Number(form.value),
        min_order: Number(form.min_order) || 0,
        max_uses: form.max_uses ? Number(form.max_uses) : null,
      });
      toast.success(`Code ${form.code.toUpperCase()} created`);
      setForm(EMPTY);
      load();
    } catch (err) {
      const msg = err.response?.data?.detail;
      toast.error(typeof msg === "string" ? msg : "Could not create coupon");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (c) => {
    try {
      await api.patch(`/coupons/${c.id}`, { active: !c.active });
      load();
    } catch {
      toast.error("Update failed");
    }
  };

  const del = async (c) => {
    try {
      await api.delete(`/coupons/${c.id}`);
      toast.success("Coupon deleted");
      load();
    } catch {
      toast.error("Delete failed");
    }
  };

  const inputCls =
    "w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-2 font-grotesk text-sm";
  const labelCls =
    "font-mono-owlz text-[0.6rem] uppercase tracking-[0.25em] text-[#5c564d] mb-1 block";

  return (
    <div data-testid="admin-coupons-page">
      <div className="mb-10">
        <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">
          — Launch drops
        </div>
        <h1 className="font-serif-display text-5xl">
          Promo <span className="italic text-[#c63a2e]">codes.</span>
        </h1>
      </div>

      <form
        onSubmit={create}
        className="bg-[#f5efe6] p-6 mb-10 grid md:grid-cols-6 gap-5 items-end"
        data-testid="coupon-create-form"
      >
        <div className="md:col-span-2">
          <label className={labelCls}>Code</label>
          <input
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            placeholder="OWLLAUNCH10"
            data-testid="coupon-code-input"
            className={`${inputCls} uppercase tracking-[0.15em]`}
          />
        </div>
        <div>
          <label className={labelCls}>Type</label>
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            data-testid="coupon-type-select"
            className={inputCls}
          >
            <option value="percent">% off</option>
            <option value="fixed">₹ off</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>{form.type === "percent" ? "Percent" : "Amount ₹"}</label>
          <input
            required
            type="number"
            min="1"
            step="any"
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            placeholder={form.type === "percent" ? "10" : "200"}
            data-testid="coupon-value-input"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Min order ₹</label>
          <input
            type="number"
            min="0"
            step="any"
            value={form.min_order}
            onChange={(e) => setForm({ ...form, min_order: e.target.value })}
            placeholder="0"
            data-testid="coupon-min-input"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Max uses</label>
          <input
            type="number"
            min="1"
            value={form.max_uses}
            onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
            placeholder="∞"
            data-testid="coupon-maxuses-input"
            className={inputCls}
          />
        </div>
        <button
          disabled={saving}
          data-testid="coupon-create-submit"
          className="btn-primary justify-center md:col-span-6 lg:col-span-1 disabled:opacity-50"
        >
          <Plus size={15} /> {saving ? "Saving…" : "Create"}
        </button>
      </form>

      {coupons.length === 0 ? (
        <p className="font-grotesk text-[#5c564d]" data-testid="coupons-empty">
          No promo codes yet. Create your first launch code above.
        </p>
      ) : (
        <div className="bg-[#f5efe6]" data-testid="coupons-table">
          <div className="grid grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto] gap-4 px-6 py-3 border-b border-[#1a1918]/15 font-mono-owlz text-[0.6rem] uppercase tracking-[0.25em] text-[#5c564d]">
            <span>Code</span>
            <span>Discount</span>
            <span>Min order</span>
            <span>Uses</span>
            <span>Status</span>
            <span />
          </div>
          {coupons.map((c) => (
            <div
              key={c.id}
              data-testid={`coupon-row-${c.code}`}
              className="grid grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto] gap-4 px-6 py-4 border-b border-[#1a1918]/10 items-center"
            >
              <span className="font-serif-display text-xl flex items-center gap-2">
                <Tag size={14} className="text-[#c63a2e]" /> {c.code}
              </span>
              <span className="font-grotesk text-sm tabular-nums">
                {c.type === "percent" ? `${c.value}% off` : `₹${c.value} off`}
              </span>
              <span className="font-grotesk text-sm tabular-nums text-[#5c564d]">
                {c.min_order ? `₹${c.min_order}` : "—"}
              </span>
              <span className="font-grotesk text-sm tabular-nums text-[#5c564d]">
                {c.used_count || 0}
                {c.max_uses ? ` / ${c.max_uses}` : ""}
              </span>
              <button
                onClick={() => toggle(c)}
                data-testid={`coupon-toggle-${c.code}`}
                className={`font-mono-owlz text-[0.6rem] uppercase tracking-[0.2em] px-3 py-1.5 border w-fit transition-colors ${
                  c.active
                    ? "border-[#2e7d32]/40 text-[#2e7d32] bg-[#2e7d32]/5"
                    : "border-[#1a1918]/20 text-[#5c564d]"
                }`}
              >
                {c.active ? "Active" : "Paused"}
              </button>
              <button
                onClick={() => del(c)}
                data-testid={`coupon-delete-${c.code}`}
                aria-label="Delete coupon"
                className="text-[#5c564d] hover:text-[#c63a2e] transition-colors"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
