import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowUpRight, Search } from "lucide-react";
import api from "../lib/api";

export const SearchOverlay = ({ open, onClose }) => {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setResults([]);
      setSearched(false);
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [open]);

  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      setSearched(false);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get("/products", {
          params: { search: q.trim(), limit: 8 },
        });
        setResults(data);
        setSearched(true);
      } catch {
        // noop
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[80] bg-[#efe5d0]/97 backdrop-blur-md overflow-y-auto"
          data-testid="search-overlay"
        >
          <div className="max-w-[900px] mx-auto px-6 md:px-10 pt-24 md:pt-32 pb-20">
            <button
              onClick={onClose}
              data-testid="search-close"
              aria-label="Close search"
              className="absolute top-6 right-6 md:top-10 md:right-10 w-11 h-11 border border-[#1a1918]/20 rounded-full flex items-center justify-center hover:bg-[#1a1918] hover:text-[#efe5d0] transition-colors"
            >
              <X size={18} />
            </button>

            <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-4">
              — Search the store
            </div>
            <div className="flex items-center gap-4 border-b-2 border-[#1a1918] pb-4">
              <Search size={26} className="text-[#c63a2e] shrink-0" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tees, hoodies, wallets…"
                data-testid="search-input"
                className="w-full bg-transparent outline-none font-serif-display text-3xl md:text-5xl placeholder:text-[#1a1918]/25"
              />
            </div>

            <div className="mt-10">
              {searched && results.length === 0 && (
                <p className="font-grotesk text-[#5c564d]" data-testid="search-no-results">
                  No owls found for “{q}”. Try “tee”, “hoodie” or “wallet”.
                </p>
              )}
              <div className="grid sm:grid-cols-2 gap-4" data-testid="search-results">
                {results.map((p, i) => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: i * 0.04 }}
                  >
                    <Link
                      to={`/product/${p.id}`}
                      onClick={onClose}
                      data-testid={`search-result-${p.id}`}
                      className="group flex gap-4 items-center bg-[#f5efe6] hover:bg-[#1a1918] hover:text-[#efe5d0] transition-colors p-3"
                    >
                      <div className="w-16 h-20 bg-[#efe5d0] overflow-hidden shrink-0">
                        {p.images?.[0] && (
                          <img src={p.images[0]} alt="" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-serif-display text-xl truncate">{p.name}</p>
                        <p className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.25em] text-[#5c564d] group-hover:text-[#efe5d0]/60">
                          {p.gender} · {p.category}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 font-mono-owlz text-sm tabular-nums shrink-0">
                        ₹{p.price.toFixed(0)}
                        <ArrowUpRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SearchOverlay;
