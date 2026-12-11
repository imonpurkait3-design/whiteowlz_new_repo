import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, Sparkles, Feather, Award } from "lucide-react";
import { LOGO_URL } from "../lib/api";

const pillars = [
  {
    icon: Award,
    title: "A premium brand.",
    body:
      "White Owlz is not fast-fashion. Every drop is engineered like a flagship — from cut to stitch to the final wash. You are wearing intent, not filler.",
  },
  {
    icon: Sparkles,
    title: "Latest trends, timeless bones.",
    body:
      "We chase what's new in silhouette, palette and print — then anchor it in classic tailoring so your pieces don't die when the trend does.",
  },
  {
    icon: Feather,
    title: "High-quality by design.",
    body:
      "260 GSM combed cotton. Bar-tacked stress points. Enzyme-washed for softness on day one. Our defect rate is under 0.4% — we inspect twice, ship once.",
  },
];

const About = () => {
  return (
    <div data-testid="about-page" className="bg-[#efe5d0] text-[#1a1918]">
      {/* Hero */}
      <section className="relative pt-40 pb-24 md:pt-52 md:pb-32 overflow-hidden">
        <motion.img
          initial={{ opacity: 0, scale: 1.1 }}
          animate={{ opacity: 0.15, scale: 1 }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
          src={LOGO_URL}
          alt=""
          aria-hidden
          className="absolute -right-40 -top-10 w-[720px] h-[720px] rounded-full mix-blend-multiply pointer-events-none"
        />
        <div className="relative max-w-[1600px] mx-auto px-6 md:px-10">
          <div className="font-mono-owlz font-bold text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-5">
            — About / White Owlz
          </div>
          <motion.h1
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="font-serif-display text-6xl md:text-8xl lg:text-9xl leading-[0.9] max-w-5xl"
          >
            A premium brand<br />
            <span className="italic text-[#c63a2e]">stitched in the dark.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.9 }}
            className="mt-10 font-grotesk text-lg md:text-xl max-w-2xl text-[#1a1918]/75 leading-relaxed"
          >
            White Owlz is a streetwear label built for the ones who stay awake — designing,
            reading, drawing, arguing with the city long after everyone else has logged off.
            We make clothes that feel like they were made with the same restlessness.
          </motion.p>
        </div>
      </section>

      {/* Pillars */}
      <section className="max-w-[1600px] mx-auto px-6 md:px-10 pb-24 md:pb-32">
        <div className="grid md:grid-cols-3 gap-6">
          {pillars.map((p, i) => {
            const Icon = p.icon;
            return (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: i * 0.1 }}
                data-testid={`about-pillar-${i}`}
                className="border border-[#1a1918]/15 bg-[#efe5d0] p-8 md:p-10 group hover:bg-[#1a1918] hover:text-[#efe5d0] transition-colors duration-500"
              >
                <Icon size={30} className="mb-6 text-[#c63a2e] group-hover:text-[#efe5d0] transition-colors" />
                <h3 className="font-serif-display text-3xl md:text-4xl mb-4 leading-tight">
                  {p.title}
                </h3>
                <p className="font-grotesk text-[0.95rem] leading-relaxed opacity-80">
                  {p.body}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Numbers / brand facts */}
      <section className="bg-[#1a1918] text-[#efe5d0] py-24 md:py-32">
        <div className="max-w-[1600px] mx-auto px-6 md:px-10">
          <div className="font-mono-owlz font-bold text-[0.68rem] uppercase tracking-[0.3em] text-[#efe5d0]/60 mb-4">
            — By the numbers
          </div>
          <h2 className="font-serif-display text-5xl md:text-7xl leading-[0.95] mb-16 max-w-4xl">
            Small in numbers.<br />
            <span className="italic text-[#c63a2e]">Loud in detail.</span>
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-y-14 gap-x-6 border-t border-[#efe5d0]/15 pt-14">
            {[
              { n: "260", u: "GSM", l: "Combed cotton weight" },
              { n: "5", u: "days", l: "Doorstep delivery" },
              { n: "0.4%", u: "", l: "Defect rate — inspected twice" },
              { n: "12k+", u: "", l: "Shoppers wearing the mark" },
            ].map((s, i) => (
              <motion.div
                key={s.l}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: i * 0.08 }}
              >
                <div className="font-serif-display text-6xl md:text-7xl leading-none">
                  {s.n}
                  <span className="font-grotesk text-lg align-top ml-2 text-[#c63a2e]">
                    {s.u}
                  </span>
                </div>
                <div className="mt-3 font-grotesk text-sm text-[#efe5d0]/70">
                  {s.l}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-[1600px] mx-auto px-6 md:px-10 py-24 md:py-32 flex flex-col md:flex-row items-end justify-between gap-10">
        <h3 className="font-serif-display text-5xl md:text-7xl leading-[0.95] max-w-2xl">
          Learn what makes<br />
          <span className="italic text-[#c63a2e]">us different.</span>
        </h3>
        <div className="flex flex-wrap gap-3">
          <Link to="/uniqueness" className="btn-primary" data-testid="about-cta-uniqueness">
            Our Uniqueness <ArrowUpRight size={16} />
          </Link>
          <Link to="/testimonials" className="btn-ghost" data-testid="about-cta-testimonials">
            Read reviews <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
};

export default About;
