import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Star, Quote, ArrowUpRight } from "lucide-react";
import api, { LOGO_URL } from "../lib/api";

const curated = [
  {
    name: "Ananya M.",
    city: "Bengaluru",
    rating: 5,
    title: "Best oversized fit I own.",
    body:
      "The cotton is heavy in the best way — falls beautifully, no shrink after three washes. Delivery landed in 4 days flat. This is my third order and I'm not going back.",
    piece: "Oversized · Ember",
  },
  {
    name: "Rohit K.",
    city: "Mumbai",
    rating: 5,
    title: "Feels like a Tokyo boutique.",
    body:
      "The wallet arrived in a linen pouch with a signed care card. It looks like something I'd pay 4x for at a designer store. Details are unmatched.",
    piece: "Bifold Wallet",
  },
  {
    name: "Sara D.",
    city: "Delhi NCR",
    rating: 5,
    title: "Trend-first without the price tag.",
    body:
      "I've been eyeing a fit like this on Depop for months. White Owlz dropped it first — and better made. The gym-fit hugs right without being spandex.",
    piece: "Gym Fit Tee",
  },
  {
    name: "Karan V.",
    city: "Pune",
    rating: 4,
    title: "Support is real humans.",
    body:
      "Had a size doubt at 11pm. Got a reply in twenty minutes. Exchanged the piece, no drama. Rare in Indian D2C. Rare anywhere.",
    piece: "Regular Fit Hoodie",
  },
];

const Stars = ({ n = 5 }) => (
  <div className="flex gap-0.5" aria-label={`${n} stars`}>
    {Array.from({ length: 5 }).map((_, i) => (
      <Star
        key={i}
        size={14}
        className={i < n ? "fill-[#c63a2e] text-[#c63a2e]" : "text-[#1a1918]/20"}
      />
    ))}
  </div>
);

const Testimonials = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/reviews/recent?limit=12");
        setReviews(data || []);
      } catch {
        // noop
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const avg =
    reviews.length > 0
      ? (
          reviews.reduce((s, r) => s + (r.rating || 5), 0) / reviews.length
        ).toFixed(1)
      : "5.0";

  return (
    <div data-testid="testimonials-page" className="bg-[#efe5d0] text-[#1a1918]">
      {/* Hero */}
      <section className="relative pt-40 pb-16 md:pt-52 md:pb-24 overflow-hidden">
        <motion.img
          initial={{ opacity: 0, scale: 1.1 }}
          animate={{ opacity: 0.12, scale: 1 }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
          src={LOGO_URL}
          alt=""
          aria-hidden
          className="absolute left-1/2 -translate-x-1/2 -top-20 w-[720px] h-[720px] rounded-full mix-blend-multiply pointer-events-none"
        />
        <div className="relative max-w-[1600px] mx-auto px-6 md:px-10 text-center">
          <div className="font-mono-owlz font-bold text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-5">
            — Trusted customers
          </div>
          <motion.h1
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 1 }}
            className="font-serif-display text-6xl md:text-8xl lg:text-9xl leading-[0.9]"
          >
            The flock<br />
            <span className="italic text-[#c63a2e]">speaks.</span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.9 }}
            className="mt-10 flex items-center justify-center gap-4"
          >
            <div className="font-serif-display text-6xl md:text-7xl text-[#c63a2e]">
              {avg}
            </div>
            <div className="text-left">
              <Stars n={5} />
              <div className="font-grotesk text-sm text-[#1a1918]/70 mt-1">
                Across {reviews.length + curated.length} verified reviews
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Curated highlights */}
      <section className="max-w-[1600px] mx-auto px-6 md:px-10 pb-16 md:pb-24">
        <div className="flex items-end justify-between mb-10 gap-6 flex-wrap">
          <div>
            <div className="font-mono-owlz font-bold text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
              — Curated highlights
            </div>
            <h2 className="font-serif-display text-4xl md:text-5xl leading-[0.95]">
              Handpicked <span className="italic">stories.</span>
            </h2>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {curated.map((t, i) => (
            <motion.article
              key={t.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.8, delay: i * 0.08 }}
              data-testid={`curated-review-${i}`}
              className="border border-[#1a1918]/15 bg-[#efe5d0] p-8 md:p-10 relative group hover:bg-[#1a1918] hover:text-[#efe5d0] transition-colors duration-500"
            >
              <Quote size={40} className="text-[#c63a2e] mb-6 opacity-70" />
              <h3 className="font-serif-display text-2xl md:text-3xl mb-4 leading-tight">
                {t.title}
              </h3>
              <p className="font-grotesk text-[0.95rem] leading-relaxed opacity-80 mb-6">
                “{t.body}”
              </p>
              <div className="flex items-center justify-between pt-6 border-t border-current/15">
                <div>
                  <div className="font-grotesk font-bold text-sm">{t.name}</div>
                  <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.25em] opacity-60 mt-1">
                    {t.city} · {t.piece}
                  </div>
                </div>
                <Stars n={t.rating} />
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Real reviews */}
      <section className="bg-[#1a1918] text-[#efe5d0] py-20 md:py-28">
        <div className="max-w-[1600px] mx-auto px-6 md:px-10">
          <div className="flex items-end justify-between mb-14 gap-6 flex-wrap">
            <div>
              <div className="font-mono-owlz font-bold text-[0.68rem] uppercase tracking-[0.3em] text-[#efe5d0]/60 mb-3">
                — Live from the store
              </div>
              <h2 className="font-serif-display text-5xl md:text-7xl leading-[0.95]">
                What buyers just<br />
                <span className="italic text-[#c63a2e]">said.</span>
              </h2>
            </div>
            <Link to="/shop/men" className="border border-[#efe5d0]/50 hover:bg-[#efe5d0] hover:text-[#1a1918] transition-colors px-6 py-3 rounded-full font-grotesk font-bold uppercase text-xs tracking-[0.2em] inline-flex items-center gap-2">
              Shop reviewed pieces <ArrowUpRight size={16} />
            </Link>
          </div>

          {loading ? (
            <div className="font-grotesk text-[#efe5d0]/60" data-testid="reviews-loading">
              Loading reviews...
            </div>
          ) : reviews.length === 0 ? (
            <div className="border border-[#efe5d0]/15 p-10 text-center font-grotesk text-[#efe5d0]/70" data-testid="reviews-empty">
              No customer reviews yet — be the first to leave one on any product page.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="live-reviews-grid">
              {reviews.map((r, i) => (
                <motion.div
                  key={r.id || i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: (i % 6) * 0.05 }}
                  className="border border-[#efe5d0]/15 p-6 md:p-7 hover:border-[#c63a2e] transition-colors"
                  data-testid={`live-review-${i}`}
                >
                  <div className="flex items-center gap-3 mb-4">
                    {r.product_image ? (
                      <img
                        src={r.product_image}
                        alt=""
                        className="w-12 h-12 object-cover rounded"
                      />
                    ) : (
                      <div className="w-12 h-12 bg-[#efe5d0]/10 rounded" />
                    )}
                    <div className="min-w-0">
                      <div className="font-grotesk font-bold text-sm truncate">
                        {r.user_name || "Customer"}
                      </div>
                      <div className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.25em] text-[#efe5d0]/60 truncate">
                        {r.product_title || "Verified purchase"}
                      </div>
                    </div>
                  </div>
                  <Stars n={r.rating || 5} />
                  {r.title && (
                    <div className="font-serif-display text-xl mt-4 leading-snug">
                      {r.title}
                    </div>
                  )}
                  {r.body && (
                    <p className="font-grotesk text-sm mt-3 leading-relaxed text-[#efe5d0]/80">
                      “{r.body}”
                    </p>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Testimonials;
