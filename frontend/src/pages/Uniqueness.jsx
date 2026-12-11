import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, Truck, ShieldCheck, TrendingUp, Gem, Leaf, Clock } from "lucide-react";
import { LOGO_URL } from "../lib/api";

const uniques = [
  {
    icon: Truck,
    tag: "Fast delivery",
    title: "At your door in 5 days.",
    body:
      "Every order is dispatched within 24 hours from our Bangalore studio and reaches your doorstep in five days flat — pan India, tracked end to end.",
    accent: "5 days",
  },
  {
    icon: Gem,
    tag: "High quality",
    title: "Premium fabric, no shortcuts.",
    body:
      "260 GSM combed cotton, garment-dyed for depth. Every seam is double-stitched, every neck-tape is fused, every wallet is full-grain leather. Nothing hollow.",
    accent: "260 GSM",
  },
  {
    icon: TrendingUp,
    tag: "Latest trends",
    title: "Trend-first, taste-forward.",
    body:
      "We watch runways, Tokyo alleys and Berlin thrift stores so you don't have to. Our drops arrive weeks before mainstream — but with the finish of a heritage house.",
    accent: "Drop 002",
  },
  {
    icon: ShieldCheck,
    tag: "Premium brand",
    title: "Built like a flagship.",
    body:
      "Numbered drops. Signed care cards. Recyclable ember-red packaging. The unboxing feels like the piece — considered, warm, made for keeps.",
    accent: "Signed",
  },
  {
    icon: Leaf,
    tag: "Small batch",
    title: "Made small, made well.",
    body:
      "We produce fewer than 300 units per drop. When it's gone, it sleeps. No re-stocks, no landfill, no compromises on the fabric mid-run.",
    accent: "< 300",
  },
  {
    icon: Clock,
    tag: "24×7 support",
    title: "Owls are up when you are.",
    body:
      "Chat, email or DM — a real human replies within four hours, every hour of the week. Fit doubts, tracking, exchanges: sorted before dawn.",
    accent: "4h reply",
  },
];

const Uniqueness = () => {
  return (
    <div data-testid="uniqueness-page" className="bg-[#efe5d0] text-[#1a1918]">
      {/* Hero */}
      <section className="relative pt-40 pb-20 md:pt-52 md:pb-28 overflow-hidden">
        <motion.img
          initial={{ opacity: 0, scale: 1.15 }}
          animate={{ opacity: 0.12, scale: 1 }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
          src={LOGO_URL}
          alt=""
          aria-hidden
          className="absolute -left-40 top-10 w-[640px] h-[640px] rounded-full mix-blend-multiply pointer-events-none"
        />
        <div className="relative max-w-[1600px] mx-auto px-6 md:px-10">
          <div className="font-mono-owlz font-bold text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-5">
            — What makes us different
          </div>
          <motion.h1
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 1 }}
            className="font-serif-display text-6xl md:text-8xl lg:text-9xl leading-[0.9] max-w-5xl"
          >
            Six reasons the <span className="italic text-[#c63a2e]">flock</span><br />
            never leaves.
          </motion.h1>
        </div>
      </section>

      {/* Grid */}
      <section className="max-w-[1600px] mx-auto px-6 md:px-10 pb-24 md:pb-32">
        <div className="grid md:grid-cols-2 gap-0 border-t border-[#1a1918]/15">
          {uniques.map((u, i) => {
            const Icon = u.icon;
            return (
              <motion.article
                key={u.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.8, delay: (i % 2) * 0.08 }}
                data-testid={`unique-item-${i}`}
                className={`p-8 md:p-12 border-b border-[#1a1918]/15 ${
                  i % 2 === 0 ? "md:border-r" : ""
                } group hover:bg-[#1a1918] hover:text-[#efe5d0] transition-colors duration-500`}
              >
                <div className="flex items-start justify-between gap-6 mb-6">
                  <Icon size={30} className="text-[#c63a2e] group-hover:text-[#efe5d0] transition-colors" />
                  <div className="font-mono-owlz font-bold text-[0.65rem] uppercase tracking-[0.3em] opacity-60">
                    / {u.tag}
                  </div>
                </div>
                <div className="font-serif-display italic text-6xl md:text-7xl text-[#c63a2e] leading-none mb-6">
                  {u.accent}
                </div>
                <h3 className="font-serif-display text-3xl md:text-4xl mb-4 leading-tight">
                  {u.title}
                </h3>
                <p className="font-grotesk text-[0.95rem] leading-relaxed opacity-80 max-w-lg">
                  {u.body}
                </p>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* Delivery promise strip */}
      <section className="bg-[#c63a2e] text-[#efe5d0] py-20 md:py-28">
        <div className="max-w-[1600px] mx-auto px-6 md:px-10 grid md:grid-cols-[2fr_1fr] items-end gap-10">
          <div>
            <div className="font-mono-owlz font-bold text-[0.68rem] uppercase tracking-[0.3em] opacity-70 mb-4">
              — Delivery promise
            </div>
            <h2 className="font-serif-display text-5xl md:text-7xl leading-[0.95] max-w-3xl">
              Ordered by dusk.<br />
              <span className="italic">Worn within the week.</span>
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/shop/men" className="bg-[#efe5d0] text-[#1a1918] px-6 py-3 rounded-full font-grotesk font-bold uppercase text-xs tracking-[0.2em] hover:bg-white transition-colors inline-flex items-center gap-2">
              Shop the drop <ArrowUpRight size={16} />
            </Link>
            <Link to="/testimonials" className="border border-[#efe5d0]/60 hover:bg-[#efe5d0] hover:text-[#1a1918] px-6 py-3 rounded-full font-grotesk font-bold uppercase text-xs tracking-[0.2em] transition-colors inline-flex items-center gap-2">
              Hear the flock <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Uniqueness;
