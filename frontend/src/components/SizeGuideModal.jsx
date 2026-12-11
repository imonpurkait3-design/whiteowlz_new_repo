import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Ruler } from "lucide-react";

const CHARTS = {
  "tshirts:oversized": {
    label: "Oversized Tee",
    note: "Cut boxy with drop shoulders and an extended hem. If between sizes, size down for a cleaner drape.",
    cols: ["Size", "Chest (in)", "Length (in)", "Shoulder (in)"],
    rows: [
      ["XS", "42", "26.5", "19"],
      ["S", "44", "27.5", "20"],
      ["M", "46", "28.5", "21"],
      ["L", "48", "29.5", "22"],
      ["XL", "50", "30.5", "23"],
    ],
  },
  "tshirts:gym-fit": {
    label: "Gym Fit Tee",
    note: "Athletic cut that hugs the chest and arms. Size up for a relaxed training fit.",
    cols: ["Size", "Chest (in)", "Length (in)", "Sleeve (in)"],
    rows: [
      ["XS", "34", "25", "7.5"],
      ["S", "36", "26", "8"],
      ["M", "38", "27", "8.5"],
      ["L", "40", "28", "9"],
      ["XL", "42", "29", "9.5"],
    ],
  },
  "tshirts:regular-fit": {
    label: "Regular Fit Tee",
    note: "Classic straight cut in combed cotton. True to size — pick your usual.",
    cols: ["Size", "Chest (in)", "Length (in)", "Shoulder (in)"],
    rows: [
      ["XS", "36", "26", "16.5"],
      ["S", "38", "27", "17"],
      ["M", "40", "28", "17.5"],
      ["L", "42", "29", "18"],
      ["XL", "44", "30", "18.5"],
    ],
  },
  hoodies: {
    label: "Hoodie",
    note: "Relaxed fit made to layer. True to size; size up for full streetwear volume.",
    cols: ["Size", "Chest (in)", "Length (in)", "Sleeve (in)"],
    rows: [
      ["S", "42", "26", "24"],
      ["M", "44", "27", "24.5"],
      ["L", "46", "28", "25"],
      ["XL", "48", "29", "25.5"],
    ],
  },
};

const TIPS = [
  ["Chest", "Measure around the fullest part, keeping the tape level under your arms."],
  ["Length", "From the highest point of the shoulder straight down to the hem."],
  ["Shoulder", "Across the back, from one shoulder seam to the other."],
];

export const SizeGuideModal = ({ open, onClose, category, subcategory }) => {
  const chart =
    CHARTS[`${category}:${subcategory}`] || CHARTS[category] || CHARTS["tshirts:regular-fit"];

  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[80] bg-[#1a1918]/50 backdrop-blur-sm flex items-center justify-center p-4 md:p-8"
          onClick={onClose}
          data-testid="size-guide-modal"
        >
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#efe5d0] w-full max-w-2xl max-h-[85vh] overflow-y-auto p-8 md:p-12 relative"
          >
            <button
              onClick={onClose}
              data-testid="size-guide-close"
              aria-label="Close size guide"
              className="absolute top-5 right-5 w-10 h-10 border border-[#1a1918]/20 rounded-full flex items-center justify-center hover:bg-[#1a1918] hover:text-[#efe5d0] transition-colors"
            >
              <X size={16} />
            </button>

            <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3 flex items-center gap-2">
              <Ruler size={13} className="text-[#c63a2e]" /> Size &amp; fit
            </div>
            <h2 className="font-serif-display text-4xl md:text-5xl leading-[0.95] mb-3">
              {chart.label} <span className="italic text-[#c63a2e]">guide.</span>
            </h2>
            <p className="font-grotesk text-sm text-[#5c564d] mb-8">{chart.note}</p>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse" data-testid="size-guide-table">
                <thead>
                  <tr>
                    {chart.cols.map((c) => (
                      <th
                        key={c}
                        className="text-left font-mono-owlz text-[0.62rem] uppercase tracking-[0.25em] text-[#5c564d] border-b border-[#1a1918]/25 pb-3 pr-4"
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {chart.rows.map((row) => (
                    <tr key={row[0]} className="hover:bg-[#f5efe6] transition-colors">
                      {row.map((cell, i) => (
                        <td
                          key={i}
                          className={`py-3 pr-4 border-b border-[#1a1918]/10 tabular-nums ${
                            i === 0
                              ? "font-serif-display text-lg"
                              : "font-grotesk text-sm text-[#1a1918]/80"
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-10 border-t border-[#1a1918]/15 pt-6 grid sm:grid-cols-3 gap-5">
              {TIPS.map(([t, d]) => (
                <div key={t}>
                  <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.25em] text-[#c63a2e] mb-1">
                    {t}
                  </div>
                  <p className="font-grotesk text-xs text-[#5c564d] leading-relaxed">{d}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SizeGuideModal;
