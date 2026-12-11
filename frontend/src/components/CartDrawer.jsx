import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Minus, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";

export const CartDrawer = () => {
  const { items, totals, drawerOpen, setDrawerOpen, update, remove } = useCart();
  const navigate = useNavigate();

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#1a1918]/50 z-[60] backdrop-blur-sm"
            data-testid="cart-overlay"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
            className="fixed right-0 top-0 bottom-0 z-[70] w-full sm:w-[480px] bg-[#efe5d0] text-[#1a1918] flex flex-col"
            data-testid="cart-drawer"
          >
            <div className="flex items-center justify-between px-8 py-6 border-b border-[#1a1918]/10">
              <div>
                <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d]">
                  Your bag
                </div>
                <div className="font-serif-display text-3xl">
                  {totals.count} {totals.count === 1 ? "piece" : "pieces"}
                </div>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                data-testid="cart-close"
                aria-label="Close cart"
                className="p-2"
              >
                <X size={22} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-8 py-6 space-y-6" data-testid="cart-items">
              {items.length === 0 ? (
                <div className="text-center py-20">
                  <p className="font-serif-display text-3xl mb-3">Empty nest.</p>
                  <p className="font-grotesk text-sm text-[#5c564d] mb-8">
                    Nothing here — go find your feathers.
                  </p>
                  <Link
                    to="/shop/men"
                    onClick={() => setDrawerOpen(false)}
                    className="btn-primary"
                    data-testid="cart-empty-shop"
                  >
                    Start Shopping
                  </Link>
                </div>
              ) : (
                items.map((it, idx) => (
                  <div
                    key={`${it.product_id}-${idx}`}
                    className="flex gap-4"
                    data-testid={`cart-item-${idx}`}
                  >
                    <div className="w-24 h-28 bg-[#f5efe6] overflow-hidden shrink-0">
                      {it.image && (
                        <img src={it.image} alt={it.name} className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between gap-2">
                        <p className="font-grotesk text-sm font-medium">{it.name}</p>
                        <p className="font-mono-owlz text-sm">₹{(it.price * it.quantity).toFixed(0)}</p>
                      </div>
                      <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.2em] text-[#5c564d] mt-1">
                        {[it.size, it.color].filter(Boolean).join(" · ") || "One size"}
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#1a1918]/20 rounded-full">
                          <button
                            onClick={() => update(idx, { quantity: Math.max(1, it.quantity - 1) })}
                            className="p-2"
                            aria-label="Decrease"
                            data-testid={`cart-dec-${idx}`}
                          >
                            <Minus size={14} />
                          </button>
                          <span className="px-3 text-sm tabular-nums">{it.quantity}</span>
                          <button
                            onClick={() => update(idx, { quantity: it.quantity + 1 })}
                            className="p-2"
                            aria-label="Increase"
                            data-testid={`cart-inc-${idx}`}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <button
                          onClick={() => remove(idx)}
                          className="text-[#5c564d]"
                          aria-label="Remove"
                          data-testid={`cart-remove-${idx}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-[#1a1918]/10 px-8 py-6 space-y-4">
                <div className="flex justify-between font-grotesk text-sm">
                  <span>Subtotal</span>
                  <span className="tabular-nums">₹{totals.subtotal.toFixed(0)}</span>
                </div>
                <div className="flex justify-between font-grotesk text-sm text-[#5c564d]">
                  <span>Shipping · Tax</span>
                  <span className="tabular-nums">₹{(totals.shipping + totals.tax).toFixed(0)}</span>
                </div>
                <div className="flex justify-between font-serif-display text-2xl border-t border-[#1a1918]/10 pt-4">
                  <span>Total</span>
                  <span className="tabular-nums">₹{totals.total.toFixed(0)}</span>
                </div>
                <button
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate("/checkout");
                  }}
                  className="btn-primary w-full justify-center"
                  data-testid="cart-checkout-btn"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

export default CartDrawer;
