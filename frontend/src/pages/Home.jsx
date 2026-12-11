import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform } from "framer-motion";
import Marquee from "react-fast-marquee";
import { ArrowUpRight, Feather } from "lucide-react";
import api, { LOGO_URL, HERO_LOGO_URL, HERO_BLINK_FRAMES } from "../lib/api";
import ProductCard from "../components/ProductCard";

const heroLines = [
  { text: "White", accent: false },
  { text: "Owlz.", accent: true },
];

const subLines = [
  "Streetwear for the ones who see in the dark.",
  "Cut in cream. Stitched in ember. Worn by the awake.",
];

const chapters = [
  {
    n: "01",
    title: "Heavy cotton, heavier ideas.",
    body:
      "We cut every piece from 260 GSM combed cotton — a fabric that holds shape, holds weight, holds memory.",
  },
  {
    n: "02",
    title: "Fit is a philosophy.",
    body:
      "Oversized. Gym Fit. Regular Fit. Three lanes, one attitude. Choose the one that moves the way you do.",
  },
  {
    n: "03",
    title: "Made small, made well.",
    body:
      "Every drop is limited. When a piece sells out, it sleeps. We would rather make less than lie more.",
  },
  {
    n: "04",
    title: "The owl watches.",
    body:
      "Our mark is a promise: we are up while the city sleeps, watching the seams, watching the wash, watching the wearer.",
  },
];

const categoryTiles = [
  {
    label: "Men",
    to: "/shop/men",
    img: "https://images.unsplash.com/photo-1622519407650-3df9883f76a5?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
  },
  {
    label: "Women",
    to: "/shop/women",
    img: "https://images.unsplash.com/photo-1582127975623-baf1e7eed613?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
  },
  {
    label: "Wallets",
    to: "/shop/wallets",
    img: "https://images.unsplash.com/photo-1627123424574-724758594e93?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
  },
];

const subCategories = [
  { label: "Oversized", slug: "oversized" },
  { label: "Gym Fit", slug: "gym-fit" },
  { label: "Regular Fit", slug: "regular-fit" },
];

const Home = () => {
  const [featured, setFeatured] = useState([]);
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const logoY = useTransform(scrollYProgress, [0, 1], [0, -180]);
  const logoScale = useTransform(scrollYProgress, [0, 1], [1, 1.15]);
  const logoRotate = useTransform(scrollYProgress, [0, 1], [0, 25]);

  // Hero owl animation: gentle WING-WAVE (whole-image rotate cycle) + a
  // sprite-based EYE BLINK. Frame 0 = open eyes (held for ~3.4s), then we
  // rapidly step 1 → 2 → 3 → 4 → 0 (~75ms each) to mimic a natural blink.
  //
  // The 5 supplied PNGs carry an opaque grey (~RGB 200) backing plate, not
  // transparency. Naive blend modes leave a visible rectangle over the cream
  // hero. We fix this once, up-front, by streaming each frame through a
  // canvas: sample the corner pixel as the "backing color", key out any pixel
  // whose distance to that color is small, and store the resulting PNG data
  // URL. From then on the sprite renders as a truly transparent owl.
  const [blinkFrame, setBlinkFrame] = useState(0);
  const [keyedFrames, setKeyedFrames] = useState(HERO_BLINK_FRAMES);

  useEffect(() => {
    let cancelled = false;
    const keyOut = (src) =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const c = document.createElement("canvas");
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            const ctx = c.getContext("2d");
            ctx.drawImage(img, 0, 0);
            const id = ctx.getImageData(0, 0, c.width, c.height);
            const d = id.data;
            // Average the 4 corners to get a robust backing color
            const corners = [
              [2, 2],
              [c.width - 3, 2],
              [2, c.height - 3],
              [c.width - 3, c.height - 3],
            ];
            let br = 0, bg = 0, bb = 0;
            corners.forEach(([x, y]) => {
              const i = (y * c.width + x) * 4;
              br += d[i]; bg += d[i + 1]; bb += d[i + 2];
            });
            br /= 4; bg /= 4; bb /= 4;
            // Two-band key: <= near ⇒ fully transparent, <= far ⇒ ramp
            const NEAR = 45; // px within this L2 distance → alpha 0
            const FAR = 78;  // px within this → linear ramp back to opaque
            for (let i = 0; i < d.length; i += 4) {
              const dr = d[i] - br;
              const dg = d[i + 1] - bg;
              const db = d[i + 2] - bb;
              const dist = Math.sqrt(dr * dr + dg * dg + db * db);
              if (dist <= NEAR) {
                d[i + 3] = 0;
              } else if (dist < FAR) {
                d[i + 3] = Math.round(((dist - NEAR) / (FAR - NEAR)) * 255);
              }
              // Boost contrast of the surviving owl artwork so it reads
              // strong against the cream page (push midtones darker).
              if (d[i + 3] > 0) {
                d[i] = Math.max(0, d[i] - 30);
                d[i + 1] = Math.max(0, d[i + 1] - 30);
                d[i + 2] = Math.max(0, d[i + 2] - 30);
              }
            }
            ctx.putImageData(id, 0, 0);
            resolve(c.toDataURL("image/png"));
          } catch {
            // If CORS taints the canvas, fall back to the raw URL
            resolve(src);
          }
        };
        img.onerror = () => resolve(src);
        img.src = src;
      });

    (async () => {
      const processed = await Promise.all(HERO_BLINK_FRAMES.map(keyOut));
      if (!cancelled) setKeyedFrames(processed);
    })();

    const timers = new Set();
    const track = (t) => { timers.add(t); return t; };
    const scheduleBlink = () => {
      if (cancelled) return;
      const holdMs = 3200 + Math.random() * 1400; // 3.2s–4.6s idle between blinks
      const stepMs = 70; // per-frame duration inside a blink
      track(
        setTimeout(() => {
          if (cancelled) return;
          const sequence = [1, 2, 3, 4, 0];
          sequence.forEach((f, i) => {
            track(
              setTimeout(() => {
                if (cancelled) return;
                setBlinkFrame(f);
                if (i === sequence.length - 1) scheduleBlink();
              }, i * stepMs)
            );
          });
        }, holdMs)
      );
    };
    scheduleBlink();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/products?featured=true&limit=8");
        setFeatured(data);
      } catch {
        // noop
      }
    })();
  }, []);

  return (
    <div data-testid="home-page" className="relative">
      {/* HERO */}
      <section
        ref={heroRef}
        className="relative min-h-[100svh] flex flex-col items-center justify-center overflow-hidden bg-[#efe5d0] pt-32 pb-16 md:pt-40"
        data-testid="hero-section"
      >
        {/* Brand wordmark — side-by-side, sits ABOVE the logo watermark */}
        <div className="relative z-10 w-full px-6 md:px-10 mb-4 md:mb-6 pointer-events-none">
          <h1 className="font-serif-display text-[13vw] md:text-[9vw] lg:text-[8vw] leading-[0.85] tracking-[-0.03em] text-[#1a1918] text-center whitespace-nowrap drop-shadow-[0_2px_0_rgba(239,229,208,0.6)]">
            {heroLines.map((l, i) => (
              <span key={i} className="mask-line !inline-block align-baseline">
                <motion.span
                  initial={{ y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1.2, delay: 0.4 + i * 0.18, ease: [0.76, 0, 0.24, 1] }}
                  className={`inline-block ${l.accent ? "italic text-[#c63a2e] ml-[0.15em]" : ""}`}
                >
                  {l.text}
                </motion.span>
              </span>
            ))}
          </h1>
        </div>

        {/* Centered hero mark BELOW the wordmark — new bold owl with wing-wave + eye-blink */}
        <div className="relative z-0 w-full flex items-center justify-center pointer-events-none" aria-hidden>
          <div className="relative w-[96vw] max-w-[1180px] aspect-[16/9]">
            {/* Wing-wave: subtle continuous rotate cycle on the whole owl */}
            <motion.div
              className="absolute inset-0"
              animate={{ rotate: [-2.2, 2.2, -2.2] }}
              transition={{ duration: 3.2, ease: "easeInOut", repeat: Infinity }}
              style={{ transformOrigin: "50% 65%" }}
            >
              {/* Sprite-driven blink using canvas-keyed frames (true alpha).
                  The grey backing plate has been removed at load-time so only
                  the owl artwork sits on the cream page. */}
              <div
                data-testid="hero-owl-logo"
                data-blink-frame={blinkFrame}
                className="w-full h-full"
                style={{
                  backgroundImage: `url(${keyedFrames[blinkFrame] || HERO_LOGO_URL})`,
                  backgroundSize: "contain",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                }}
              />
            </motion.div>
          </div>
        </div>

        <div className="relative z-10 max-w-[1600px] w-full mx-auto px-6 md:px-10 mt-10 md:mt-14">
          <div className="grid md:grid-cols-[1fr_auto] items-end gap-8">
            <div className="max-w-xl">
              {subLines.map((s, i) => (
                <span key={i} className="mask-line font-serif-display italic text-xl md:text-3xl text-[#1a1918]/80 leading-snug">
                  <motion.span
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 1, delay: 1.0 + i * 0.14, ease: [0.76, 0, 0.24, 1] }}
                    className="block"
                  >
                    {s}
                  </motion.span>
                </span>
              ))}
            </div>
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.4, duration: 0.8 }}
              className="flex flex-wrap gap-3"
            >
              <Link to="/shop/men" className="btn-primary" data-testid="hero-shop-men">
                Shop Men <ArrowUpRight size={16} />
              </Link>
              <Link to="/shop/women" className="btn-ghost" data-testid="hero-shop-women">
                Shop Women <ArrowUpRight size={16} />
              </Link>
            </motion.div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.8, duration: 1 }}
          className="relative z-10 border-t border-[#1a1918]/15 grid grid-cols-3 divide-x divide-[#1a1918]/15 font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#1a1918]/70"
        >
          <div className="px-6 md:px-10 py-5">Drop 002 / SS26</div>
          <div className="px-6 md:px-10 py-5 hidden md:block">Cut in Cream · Stitched in Ember</div>
          <div className="px-6 md:px-10 py-5 text-right md:text-left flex items-center gap-2">
            <Feather size={12} /> Free shipping over ₹999
          </div>
        </motion.div>
      </section>

      {/* MARQUEE */}
      <section className="py-10 md:py-14 border-y border-[#1a1918]/10 bg-[#efe5d0] overflow-hidden">
        <Marquee gradient={false} speed={35} pauseOnHover>
          {[
            "Oversized",
            "Gym Fit",
            "Regular Fit",
            "Hoodies",
            "Wallets",
            "Made small",
            "Made well",
            "All eyes open",
          ]
            .concat([
              "Oversized",
              "Gym Fit",
              "Regular Fit",
              "Hoodies",
              "Wallets",
              "Made small",
              "Made well",
              "All eyes open",
            ])
            .map((word, i) => (
              <span
                key={i}
                className="font-serif-display italic text-[8vw] md:text-[5.5vw] text-[#1a1918] mx-14 flex items-center gap-14"
              >
                {word}
                <span className="text-[#c63a2e] not-italic">✦</span>
              </span>
            ))}
        </Marquee>
      </section>

      {/* CATEGORY TILES */}
      <section className="max-w-[1600px] mx-auto px-6 md:px-10 py-24 md:py-32" data-testid="categories-section">
        <div className="flex items-end justify-between mb-14 gap-6 flex-wrap">
          <div>
            <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
              — Chapters of the Wardrobe
            </div>
            <h2 className="font-serif-display text-5xl md:text-7xl leading-[0.95]">
              Three doors.<br />
              <span className="italic text-[#c63a2e]">One flock.</span>
            </h2>
          </div>
          <Link to="/shop/men" className="btn-ghost hidden md:inline-flex">
            All products <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {categoryTiles.map((c, idx) => (
            <motion.div
              key={c.label}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.9, delay: idx * 0.12, ease: [0.16, 1, 0.3, 1] }}
            >
              <Link to={c.to} className="group block" data-testid={`category-tile-${c.label.toLowerCase()}`}>
                <div className="product-frame aspect-[3/4] mb-4">
                  <img src={c.img} alt={c.label} className="w-full h-full object-cover" />
                </div>
                <div className="flex items-center justify-between">
                  <h3 className="font-serif-display text-3xl md:text-4xl">
                    {c.label}
                  </h3>
                  <ArrowUpRight
                    className="transition-transform duration-500 group-hover:translate-x-2 group-hover:-translate-y-1"
                    size={26}
                  />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

        {/* T-shirt sub-lanes */}
        <div className="mt-20 grid md:grid-cols-4 gap-6 items-center">
          <div className="md:col-span-1">
            <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
              Fit is a philosophy
            </div>
            <h3 className="font-serif-display text-4xl leading-[0.95]">
              Pick your <span className="italic text-[#c63a2e]">lane.</span>
            </h3>
          </div>
          {subCategories.map((s) => (
            <Link
              key={s.slug}
              to={`/shop/tshirts?subcategory=${s.slug}`}
              className="group block border border-[#1a1918]/15 hover:border-[#c63a2e] hover:bg-[#c63a2e] hover:text-[#efe5d0] transition-colors duration-500 px-8 py-10"
              data-testid={`subcategory-${s.slug}`}
            >
              <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] opacity-60 mb-3">
                T-Shirts / {s.label}
              </div>
              <div className="font-serif-display text-3xl flex items-center justify-between">
                {s.label}
                <ArrowUpRight
                  size={20}
                  className="transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* MANIFESTO */}
      <section
        id="manifesto"
        className="bg-[#1a1918] text-[#efe5d0] py-24 md:py-40"
        data-testid="manifesto-section"
      >
        <div className="max-w-[1600px] mx-auto px-6 md:px-10">
          <div className="grid md:grid-cols-[1fr_auto] items-end gap-6 mb-20">
            <div>
              <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#efe5d0]/60 mb-3">
                — Manifesto
              </div>
              <h2 className="font-serif-display text-6xl md:text-8xl leading-[0.9]">
                We stitch<br />
                <span className="italic text-[#c63a2e]">the night.</span>
              </h2>
            </div>
            <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#efe5d0]/60 max-w-xs md:text-right">
              Four beliefs / One cotton
            </div>
          </div>
          <div className="divide-y divide-[#efe5d0]/15 border-t border-[#efe5d0]/15">
            {chapters.map((ch, idx) => (
              <motion.article
                key={ch.n}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.8, delay: idx * 0.05 }}
                className="grid md:grid-cols-[120px_1fr_2fr] gap-8 py-10 md:py-14 items-start"
              >
                <div className="font-serif-display italic text-6xl md:text-7xl text-[#c63a2e]">
                  {ch.n}
                </div>
                <h3 className="font-serif-display text-3xl md:text-4xl leading-[1.05]">
                  {ch.title}
                </h3>
                <p className="font-grotesk text-lg leading-relaxed text-[#efe5d0]/80">
                  {ch.body}
                </p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED */}
      <section className="max-w-[1600px] mx-auto px-6 md:px-10 py-24 md:py-32" data-testid="featured-section">
        <div className="flex items-end justify-between mb-14 gap-6 flex-wrap">
          <div>
            <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
              — Now flying
            </div>
            <h2 className="font-serif-display text-5xl md:text-7xl leading-[0.95]">
              Featured <span className="italic">pieces.</span>
            </h2>
          </div>
          <Link to="/shop/men" className="btn-ghost">
            View all <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-10">
          {featured.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-[1600px] mx-auto px-6 md:px-10 pb-28 md:pb-40">
        <div className="bg-[#c63a2e] text-[#efe5d0] p-10 md:p-20 relative overflow-hidden">
          <div className="relative z-10 max-w-2xl">
            <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] mb-6 opacity-70">
              — Owl mail
            </div>
            <h3 className="font-serif-display text-5xl md:text-7xl leading-[0.95] mb-8">
              Get the next drop <span className="italic">before dawn.</span>
            </h3>
            <p className="font-grotesk text-lg mb-8 opacity-80">
              Rare drops. Field notes. Early access. No spam ever.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                e.target.reset();
              }}
              className="flex flex-col sm:flex-row gap-3"
            >
              <input
                type="email"
                required
                placeholder="your@email.com"
                data-testid="newsletter-email"
                className="flex-1 bg-transparent border-b border-[#efe5d0]/40 focus:border-[#efe5d0] outline-none py-3 font-grotesk placeholder:text-[#efe5d0]/50"
              />
              <button
                type="submit"
                className="bg-[#efe5d0] text-[#1a1918] px-6 py-3 rounded-full font-grotesk uppercase text-xs tracking-[0.2em] hover:bg-white transition-colors"
                data-testid="newsletter-submit"
              >
                Join the flock
              </button>
            </form>
          </div>
          <img
            src={LOGO_URL}
            alt=""
            aria-hidden
            className="absolute -right-24 -bottom-24 w-[420px] h-[420px] rounded-full opacity-30 pointer-events-none"
          />
        </div>
      </section>
    </div>
  );
};

export default Home;
