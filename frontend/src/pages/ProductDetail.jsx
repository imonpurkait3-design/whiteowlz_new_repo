import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Heart, Truck, RefreshCw, ShieldCheck, Star, ArrowUpRight, Camera, Video, X, Play, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import api from "../lib/api";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import SizeGuideModal from "../components/SizeGuideModal";

const ProductDetail = () => {
  const { id } = useParams();
  const { add } = useCart();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [activeImg, setActiveImg] = useState(0);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: "", body: "", media: [] });
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [wishing, setWishing] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [lightbox, setLightbox] = useState(null); // { type, url } | null

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/products/${id}`);
        setProduct(data);
        if (data.variants?.[0]?.size) setSize(data.variants[0].size);
        if (data.variants?.[0]?.color) setColor(data.variants[0].color);
      } catch {
        toast.error("Product not found");
      }
      try {
        const { data } = await api.get(`/products/${id}/reviews`);
        setReviews(data);
      } catch {
        // noop
      }
    })();
  }, [id]);

  const submitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please sign in to review");
      return;
    }
    try {
      const { data } = await api.post("/reviews", {
        product_id: id,
        rating: Number(reviewForm.rating),
        title: reviewForm.title,
        body: reviewForm.body,
        media: reviewForm.media,
      });
      setReviews((r) => [data, ...r]);
      setReviewForm({ rating: 5, title: "", body: "", media: [] });
      toast.success("Thanks for the review!");
    } catch (err) {
      toast.error("Could not post review");
    }
  };

  const uploadReviewMedia = async (files) => {
    if (!user) {
      toast.error("Please sign in to attach photos");
      return;
    }
    const list = Array.from(files || []);
    if (list.length === 0) return;
    const remaining = 6 - reviewForm.media.length;
    if (remaining <= 0) {
      toast.error("Up to 6 attachments per review");
      return;
    }
    const toUpload = list.slice(0, remaining);
    setUploadingMedia(true);
    const toastId = toast.loading(`Uploading ${toUpload.length} file${toUpload.length > 1 ? "s" : ""}...`);
    try {
      const uploaded = await Promise.all(
        toUpload.map(async (f) => {
          const fd = new FormData();
          fd.append("file", f);
          const { data } = await api.post("/reviews/upload", fd, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          return { type: data.type, url: data.url };
        })
      );
      setReviewForm((r) => ({ ...r, media: [...r.media, ...uploaded] }));
      toast.success(`${uploaded.length} attached`, { id: toastId });
    } catch (err) {
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Upload failed", { id: toastId });
    } finally {
      setUploadingMedia(false);
    }
  };

  const removeMedia = (idx) => {
    setReviewForm((r) => ({ ...r, media: r.media.filter((_, i) => i !== idx) }));
  };

  const toggleWishlist = async () => {
    if (!user) {
      toast.error("Sign in to save to wishlist");
      return;
    }
    setWishing(true);
    try {
      await api.post("/wishlist", { product_id: id });
      toast.success("Saved to wishlist");
    } catch {
      toast.error("Could not save");
    } finally {
      setWishing(false);
    }
  };

  if (!product) {
    return (
      <div className="pt-40 pb-24 max-w-[1600px] mx-auto px-6 md:px-10">
        <div className="animate-pulse grid md:grid-cols-2 gap-10">
          <div className="aspect-[3/4] bg-[#1a1918]/5" />
          <div className="space-y-6">
            <div className="h-12 bg-[#1a1918]/5" />
            <div className="h-8 w-40 bg-[#1a1918]/5" />
            <div className="h-24 bg-[#1a1918]/5" />
          </div>
        </div>
      </div>
    );
  }

  const sizes = [...new Set((product.variants || []).map((v) => v.size).filter(Boolean))];
  const colors = [...new Set((product.variants || []).map((v) => v.color).filter(Boolean))];
  const avg =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  return (
    <div className="pt-32 md:pt-36 pb-24" data-testid="pdp-page">
      <div className="max-w-[1600px] mx-auto px-6 md:px-10">
        <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#5c564d] mb-8">
          <Link to="/">Home</Link> / <Link to={`/shop/${product.gender === "unisex" ? "men" : product.gender}`}>{product.gender}</Link> / {product.category}
        </div>

        <div className="grid md:grid-cols-[1.15fr_1fr] gap-10 lg:gap-20 items-start">
          {/* Images */}
          <div>
            <motion.div
              key={activeImg}
              initial={{ opacity: 0.4, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="product-frame aspect-[4/5] mb-4"
            >
              {product.images?.[activeImg] && (
                <img
                  src={product.images[activeImg]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                  data-testid="pdp-main-image"
                />
              )}
            </motion.div>
            {product.images?.length > 1 && (
              <div className="flex gap-3 overflow-x-auto no-scrollbar">
                {product.images.map((im, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    data-testid={`pdp-thumb-${i}`}
                    className={`w-20 h-24 shrink-0 border ${
                      i === activeImg ? "border-[#c63a2e]" : "border-transparent"
                    }`}
                    aria-label={`Image ${i + 1}`}
                  >
                    <img src={im} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="md:sticky md:top-28">
            <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
              {product.gender} · {product.category}{product.subcategory ? ` · ${product.subcategory.replace("-", " ")}` : ""}
            </div>
            <h1 className="font-serif-display text-5xl md:text-6xl leading-[0.95] mb-5">
              {product.name}
            </h1>
            <div className="flex items-baseline gap-4 mb-6">
              <span className="font-serif-display italic text-3xl text-[#c63a2e]">
                ₹{product.price.toFixed(0)}
              </span>
              {product.compare_at_price && (
                <span className="font-mono-owlz text-sm text-[#5c564d] line-through">
                  ₹{product.compare_at_price.toFixed(0)}
                </span>
              )}
              {avg && (
                <span className="font-mono-owlz text-xs uppercase tracking-[0.2em] text-[#5c564d] flex items-center gap-1 ml-auto">
                  <Star size={12} fill="#c63a2e" strokeWidth={0} /> {avg} · {reviews.length}
                </span>
              )}
            </div>
            <p className="font-grotesk text-lg text-[#1a1918]/80 leading-relaxed mb-8">
              {product.description}
            </p>

            {sizes.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#5c564d]">
                    Size
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(true)}
                    data-testid="size-guide-open"
                    className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.25em] underline underline-offset-4 text-[#c63a2e] hover:text-[#1a1918] transition-colors"
                  >
                    Size guide
                  </button>
                </div>
                <div className="flex flex-wrap gap-2" data-testid="pdp-sizes">
                  {sizes.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSize(s)}
                      data-testid={`size-${s}`}
                      className={`min-w-12 h-11 px-4 border font-grotesk uppercase text-xs tracking-[0.15em] transition-colors ${
                        size === s
                          ? "bg-[#1a1918] text-[#efe5d0] border-[#1a1918]"
                          : "border-[#1a1918]/20 hover:border-[#1a1918]"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {colors.length > 0 && (
              <div className="mb-8">
                <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
                  Colour
                </div>
                <div className="flex flex-wrap gap-2">
                  {colors.map((c) => (
                    <button
                      key={c}
                      onClick={() => setColor(c)}
                      data-testid={`color-${c}`}
                      className={`px-4 h-11 border font-grotesk uppercase text-xs tracking-[0.15em] transition-colors ${
                        color === c
                          ? "bg-[#1a1918] text-[#efe5d0] border-[#1a1918]"
                          : "border-[#1a1918]/20 hover:border-[#1a1918]"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3 mb-8">
              <button
                data-testid="pdp-add-to-cart"
                onClick={() => {
                  add(product, { size, color });
                  toast.success("Added to bag");
                }}
                className="btn-primary flex-1 justify-center"
              >
                Add to Bag <ArrowUpRight size={16} />
              </button>
              <button
                data-testid="pdp-wishlist"
                onClick={toggleWishlist}
                disabled={wishing}
                className="btn-ghost !px-5"
                aria-label="Save to wishlist"
              >
                <Heart size={16} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-[#1a1918]/10 pt-6 font-mono-owlz text-[0.65rem] uppercase tracking-[0.25em] text-[#5c564d]">
              <div className="flex items-start gap-2"><Truck size={14} /> Free ₹999+</div>
              <div className="flex items-start gap-2"><RefreshCw size={14} /> 14 day returns</div>
              <div className="flex items-start gap-2"><ShieldCheck size={14} /> Secure checkout</div>
            </div>
          </div>
        </div>

        {/* Reviews */}
        <section className="mt-32 border-t border-[#1a1918]/15 pt-16" data-testid="reviews-section">
          <div className="flex items-end justify-between mb-12 flex-wrap gap-6">
            <div>
              <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
                — Field notes
              </div>
              <h2 className="font-serif-display text-5xl md:text-6xl leading-[0.95]">
                What the flock <span className="italic text-[#c63a2e]">says.</span>
              </h2>
            </div>
            {avg && (
              <div className="font-serif-display text-4xl">
                {avg} <span className="italic text-[#c63a2e]">/</span> 5
                <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.25em] text-[#5c564d] mt-1">
                  {reviews.length} reviews
                </div>
              </div>
            )}
          </div>

          {/* Customer photo strip — social proof at a glance */}
          {(() => {
            const mediaTiles = reviews
              .flatMap((r) =>
                (r.media || []).map((m) => ({ ...m, user_name: r.user_name, rating: r.rating, review_id: r.id }))
              )
              .slice(0, 12);
            if (mediaTiles.length === 0) return null;
            return (
              <div className="mb-14" data-testid="customer-photos-strip">
                <div className="flex items-end justify-between mb-5 gap-4 flex-wrap">
                  <div>
                    <div className="font-mono-owlz font-bold text-[0.65rem] uppercase tracking-[0.3em] text-[#c63a2e] mb-2">
                      — Real customers · real photos
                    </div>
                    <div className="font-serif-display text-2xl italic text-[#1a1918]/80">
                      Straight from the flock.
                    </div>
                  </div>
                  <div className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.3em] text-[#5c564d]">
                    {mediaTiles.length} shared moments
                  </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 sm:gap-3">
                  {mediaTiles.map((m, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setLightbox(m)}
                      data-testid={`photo-tile-${i}`}
                      className="relative aspect-square overflow-hidden bg-[#1a1918]/5 group"
                    >
                      {m.type === "video" ? (
                        <>
                          <video src={m.url} className="w-full h-full object-cover" muted playsInline />
                          <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                            <div className="w-9 h-9 rounded-full bg-white/90 flex items-center justify-center">
                              <Play size={14} className="text-[#1a1918] ml-0.5" fill="#1a1918" />
                            </div>
                          </div>
                        </>
                      ) : (
                        <img src={m.url} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                      )}
                      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent p-2 text-[10px] font-grotesk text-white flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="truncate">{m.user_name}</span>
                        <span className="flex items-center gap-0.5">
                          <Star size={9} fill="#c63a2e" color="#c63a2e" />{m.rating}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="space-y-8 max-w-3xl mx-auto">
            <div className="flex items-end justify-between gap-4 flex-wrap">
              <div>
                <div className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#5c564d]">
                  — Top reviews
                </div>
                <div className="font-serif-display text-2xl italic text-[#1a1918]/80 mt-1">
                  Only delivered customers can write here.
                </div>
              </div>
              <Link
                to="/account"
                data-testid="pdp-write-review-cta"
                className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.25em] text-[#c63a2e] hover:underline"
              >
                Received a piece? Review it from your account →
              </Link>
            </div>

            {reviews.length === 0 && (
              <p className="font-grotesk text-[#5c564d]" data-testid="pdp-no-reviews">
                No notes yet. Be the first — after your order is delivered.
              </p>
            )}
            {reviews.map((r) => (
              <div key={r.id} className="border-b border-[#1a1918]/10 pb-8" data-testid={`review-card-${r.id}`}>
                <div className="flex items-center justify-between mb-2 gap-3 flex-wrap">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} size={14} fill="#c63a2e" color="#c63a2e" />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    {r.verified && (
                      <span
                        data-testid={`review-verified-${r.id}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.6rem] font-mono-owlz uppercase tracking-[0.2em] bg-[#e8f5ea] text-[#1f6f3a] border border-[#1f6f3a]/25"
                        title="Verified purchase"
                      >
                        <BadgeCheck size={11} strokeWidth={2.5} /> Verified
                      </span>
                    )}
                    <span className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.25em] text-[#5c564d]">
                      {r.user_name}
                    </span>
                    {user?.role === "admin" && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm("Remove this review from the storefront?")) return;
                          try {
                            await api.delete(`/reviews/${r.id}`);
                            setReviews((rs) => rs.filter((x) => x.id !== r.id));
                            toast.success("Review removed");
                          } catch {
                            toast.error("Could not remove");
                          }
                        }}
                        data-testid={`admin-review-delete-${r.id}`}
                        className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.58rem] font-mono-owlz uppercase tracking-[0.2em] bg-[#f5e5e2] text-[#c63a2e] border border-[#c63a2e]/25 hover:bg-[#c63a2e] hover:text-[#efe5d0] transition-colors"
                        title="Delete review (admin)"
                      >
                        <X size={10} strokeWidth={2.5} /> Delete
                      </button>
                    )}
                  </div>
                </div>
                <h4 className="font-serif-display text-2xl mb-1">{r.title}</h4>
                <p className="font-grotesk text-[#1a1918]/80">{r.body}</p>

                {r.media && r.media.length > 0 && (
                  <div className="mt-4 grid grid-cols-4 sm:grid-cols-5 gap-2" data-testid={`review-media-${r.id}`}>
                    {r.media.map((m, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setLightbox(m)}
                        className="relative aspect-square overflow-hidden bg-[#1a1918]/5 group border border-[#1a1918]/10"
                      >
                        {m.type === "video" ? (
                          <>
                            <video src={m.url} className="w-full h-full object-cover" muted playsInline />
                            <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <div className="w-8 h-8 rounded-full bg-white/90 flex items-center justify-center">
                                <Play size={12} className="text-[#1a1918] ml-0.5" fill="#1a1918" />
                              </div>
                            </div>
                          </>
                        ) : (
                          <img src={m.url} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Lightbox for review media */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setLightbox(null)}
          data-testid="review-lightbox"
        >
          <button
            className="absolute top-6 right-6 text-white/80 hover:text-white p-2"
            aria-label="Close"
            data-testid="review-lightbox-close"
          >
            <X size={28} />
          </button>
          <div
            className="max-w-4xl max-h-[85vh] w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {lightbox.type === "video" ? (
              <video src={lightbox.url} controls autoPlay className="max-w-full max-h-[85vh] rounded" />
            ) : (
              <img src={lightbox.url} alt="" className="max-w-full max-h-[85vh] object-contain rounded" />
            )}
          </div>
        </div>
      )}
      <SizeGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        category={product.category}
        subcategory={product.subcategory}
      />
    </div>
  );
};

export default ProductDetail;
