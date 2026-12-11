import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { toast } from "sonner";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import ProductCard from "../components/ProductCard";

const Wishlist = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    if (!loading && !user) navigate("/login");
  }, [user, loading, navigate]);

  const load = async () => {
    try {
      const { data } = await api.get("/wishlist");
      setItems(data);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  const removeItem = async (pid) => {
    try {
      await api.delete(`/wishlist/${pid}`);
      setItems((it) => it.filter((p) => p.id !== pid));
      toast.success("Removed");
    } catch {
      toast.error("Could not remove");
    }
  };

  if (loading || !user) return null;

  return (
    <div className="pt-32 pb-24" data-testid="wishlist-page">
      <div className="max-w-[1600px] mx-auto px-6 md:px-10">
        <div className="mb-14">
          <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
            — Saved wings
          </div>
          <h1 className="font-serif-display text-6xl md:text-8xl leading-[0.9]">
            Your <span className="italic text-[#c63a2e]">wishlist.</span>
          </h1>
        </div>
        {busy ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="aspect-[3/4] bg-[#1a1918]/5 animate-pulse" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="py-24 text-center">
            <p className="font-serif-display text-4xl mb-4">Nothing saved yet.</p>
            <Link to="/shop/men" className="btn-primary">Start browsing</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-10">
            {items.map((p, i) => (
              <div key={p.id} className="relative group">
                <ProductCard product={p} index={i} />
                <button
                  onClick={() => removeItem(p.id)}
                  data-testid={`wishlist-remove-${p.id}`}
                  className="absolute top-3 left-3 bg-[#efe5d0] text-[#1a1918] rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label="Remove"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Wishlist;
