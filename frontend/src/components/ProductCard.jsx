import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

export const ProductCard = ({ product, index = 0 }) => {
  const img = (product.images && product.images[0]) || "";
  const discount =
    product.compare_at_price && product.compare_at_price > product.price
      ? Math.round(
          ((product.compare_at_price - product.price) / product.compare_at_price) * 100
        )
      : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, delay: (index % 4) * 0.08, ease: [0.16, 1, 0.3, 1] }}
      data-testid={`product-card-${product.id}`}
      className="group"
    >
      <Link to={`/product/${product.id}`} className="block">
        <div className="product-frame aspect-[3/4] mb-4 relative">
          {img && (
            <img
              src={img}
              alt={product.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          )}
          {product.tags?.includes("new") && (
            <span className="absolute top-4 left-4 z-10 bg-[#efe5d0] text-[#1a1918] font-mono-owlz text-[0.6rem] tracking-[0.3em] uppercase px-3 py-1">
              New
            </span>
          )}
          {discount > 0 && (
            <span className="absolute top-4 right-4 z-10 bg-[#c63a2e] text-[#efe5d0] font-mono-owlz text-[0.6rem] tracking-[0.3em] uppercase px-3 py-1">
              -{discount}%
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="font-serif-display text-xl md:text-2xl leading-tight text-[#1a1918]">
            {product.name}
          </h3>
          <div className="text-right shrink-0">
            <div className="font-mono-owlz text-sm tabular-nums text-[#1a1918]">
              ₹{product.price.toFixed(0)}
            </div>
            {product.compare_at_price && (
              <div className="font-mono-owlz text-xs tabular-nums text-[#5c564d] line-through">
                ₹{product.compare_at_price.toFixed(0)}
              </div>
            )}
          </div>
        </div>
        <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mt-1">
          {product.gender === "unisex" ? "Unisex" : product.gender} · {product.category}
          {product.subcategory ? ` · ${product.subcategory.replace("-", " ")}` : ""}
        </div>
      </Link>
    </motion.div>
  );
};

export default ProductCard;
