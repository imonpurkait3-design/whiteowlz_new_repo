import React, { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../lib/api";
import ProductCard from "../components/ProductCard";

const TITLES = {
  men: { eyebrow: "— The men's floor", title: "For the ones", accent: "who walk in first." },
  women: { eyebrow: "— The women's floor", title: "For the ones", accent: "who arrive as themselves." },
  hoodies: { eyebrow: "— Heavy layers", title: "Fleece,", accent: "and quiet weight." },
  wallets: { eyebrow: "— Small carry", title: "Leather that", accent: "learns you." },
  tshirts: { eyebrow: "— The uniform", title: "Three fits.", accent: "One cotton." },
};

const subFits = [
  { label: "All", slug: "" },
  { label: "Oversized", slug: "oversized" },
  { label: "Gym Fit", slug: "gym-fit" },
  { label: "Regular Fit", slug: "regular-fit" },
];

const Shop = () => {
  const { section } = useParams(); // men | women | hoodies | wallets | tshirts
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const currentSub = searchParams.get("subcategory") || "";
  const sort = searchParams.get("sort") || "featured";

  const meta = TITLES[section] || TITLES.men;

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      const params = {};
      if (section === "men" || section === "women") params.gender = section;
      if (section === "hoodies") params.category = "hoodies";
      if (section === "wallets") params.category = "wallets";
      if (section === "tshirts") params.category = "tshirts";
      if (currentSub) params.subcategory = currentSub;
      try {
        const { data } = await api.get("/products", { params });
        if (mounted) setProducts(data);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [section, currentSub]);

  const sorted = useMemo(() => {
    const arr = [...products];
    if (sort === "price-asc") arr.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") arr.sort((a, b) => b.price - a.price);
    if (sort === "new") arr.sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
    return arr;
  }, [products, sort]);

  const showSubcat = section === "tshirts" || section === "men" || section === "women";

  return (
    <div className="pt-32 md:pt-40 pb-24" data-testid={`shop-${section}-page`}>
      <div className="max-w-[1600px] mx-auto px-6 md:px-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="mb-14"
        >
          <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-4">
            {meta.eyebrow}
          </div>
          <h1 className="font-serif-display text-6xl md:text-8xl lg:text-9xl leading-[0.9]">
            {meta.title} <span className="italic text-[#c63a2e]">{meta.accent}</span>
          </h1>
        </motion.div>

        <div className="flex flex-wrap items-center justify-between gap-5 border-y border-[#1a1918]/15 py-5 mb-10">
          {showSubcat ? (
            <div className="flex flex-wrap items-center gap-2" data-testid="shop-filters">
              {subFits.map((s) => (
                <button
                  key={s.slug}
                  onClick={() => {
                    const nx = new URLSearchParams(searchParams);
                    if (s.slug) nx.set("subcategory", s.slug);
                    else nx.delete("subcategory");
                    setSearchParams(nx);
                  }}
                  data-testid={`filter-${s.slug || "all"}`}
                  className={`px-4 py-2 rounded-full font-grotesk text-xs uppercase tracking-[0.2em] transition-colors ${
                    (currentSub || "") === s.slug
                      ? "bg-[#1a1918] text-[#efe5d0]"
                      : "bg-transparent text-[#1a1918] border border-[#1a1918]/20 hover:bg-[#1a1918]/5"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-3 font-grotesk text-xs uppercase tracking-[0.2em]">
            <span className="text-[#5c564d]">{loading ? "…" : `${sorted.length} pieces`}</span>
            <select
              value={sort}
              onChange={(e) => {
                const nx = new URLSearchParams(searchParams);
                nx.set("sort", e.target.value);
                setSearchParams(nx);
              }}
              data-testid="shop-sort"
              className="bg-transparent border border-[#1a1918]/20 rounded-full px-3 py-1.5"
            >
              <option value="featured">Featured</option>
              <option value="new">New in</option>
              <option value="price-asc">Price ↑</option>
              <option value="price-desc">Price ↓</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-10">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] bg-[#1a1918]/5 animate-pulse" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="py-32 text-center">
            <p className="font-serif-display text-4xl mb-4">Nothing perched here yet.</p>
            <p className="font-grotesk text-[#5c564d]">The next drop is coming. Check back soon.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-10" data-testid="product-grid">
            {sorted.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Shop;
