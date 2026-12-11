import React, { createContext, useContext, useEffect, useState, useMemo } from "react";

const CartContext = createContext(null);
const KEY = "owlz_cart_v1";

export const CartProvider = ({ children }) => {
  const [items, setItems] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {
      // noop
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items, hydrated]);

  const add = (product, { size, color, quantity = 1 } = {}) => {
    setItems((prev) => {
      const key = `${product.id}::${size || ""}::${color || ""}`;
      const found = prev.find(
        (i) => `${i.product_id}::${i.size || ""}::${i.color || ""}` === key
      );
      if (found) {
        return prev.map((i) =>
          i === found ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          price: product.price,
          image: (product.images && product.images[0]) || "",
          size,
          color,
          quantity,
        },
      ];
    });
    setDrawerOpen(true);
  };

  const update = (idx, patch) => {
    setItems((prev) => prev.map((i, k) => (k === idx ? { ...i, ...patch } : i)));
  };

  const remove = (idx) => {
    setItems((prev) => prev.filter((_, k) => k !== idx));
  };

  const clear = () => setItems([]);

  const totals = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const shipping = subtotal >= 999 || subtotal === 0 ? 0 : 79;
    const tax = Math.round(subtotal * 0.05 * 100) / 100;
    const total = subtotal + shipping + tax;
    const count = items.reduce((s, i) => s + i.quantity, 0);
    return { subtotal, shipping, tax, total, count };
  }, [items]);

  return (
    <CartContext.Provider
      value={{ items, totals, add, update, remove, clear, drawerOpen, setDrawerOpen }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
