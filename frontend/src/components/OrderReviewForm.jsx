import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Camera, Video, X, Play, Star, Send } from "lucide-react";
import api from "../lib/api";

/**
 * Inline "Write a review" form for a single item inside a delivered order.
 * The delivery gate is enforced by the backend on POST /reviews, but we only
 * render this widget for delivered orders anyway.
 */
const OrderReviewForm = ({ item, onDone }) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ rating: 5, title: "", body: "", media: [] });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const uploadMedia = async (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    const remaining = 6 - form.media.length;
    if (remaining <= 0) {
      toast.error("Up to 6 attachments per review");
      return;
    }
    const toUpload = list.slice(0, remaining);
    setUploading(true);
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
      setForm((r) => ({ ...r, media: [...r.media, ...uploaded] }));
      toast.success(`${uploaded.length} attached`, { id: toastId });
    } catch (err) {
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Upload failed", { id: toastId });
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) {
      toast.error("Please add a title and note");
      return;
    }
    setSaving(true);
    try {
      await api.post("/reviews", {
        product_id: item.product_id,
        rating: Number(form.rating),
        title: form.title.trim(),
        body: form.body.trim(),
        media: form.media,
      });
      toast.success("Thanks for the review!");
      setOpen(false);
      setForm({ rating: 5, title: "", body: "", media: [] });
      onDone?.();
    } catch (err) {
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Could not post review");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-testid={`order-review-${item.product_id}`} className="mt-2">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-testid={`order-review-open-${item.product_id}`}
          className="inline-flex items-center gap-2 text-[0.72rem] font-mono-owlz uppercase tracking-[0.25em] text-[#c63a2e] hover:underline"
        >
          <Star size={12} /> Rate & review
        </button>
      ) : (
        <AnimatePresence>
          <motion.form
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={submit}
            className="mt-3 p-4 bg-white/70 border border-[#1a1918]/10 rounded-lg space-y-3"
            data-testid={`order-review-form-${item.product_id}`}
          >
            <div className="flex items-center justify-between">
              <div className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.3em] text-[#5c564d]">
                Reviewing · <span className="text-[#1a1918]">{item.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                data-testid={`order-review-close-${item.product_id}`}
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setForm((f) => ({ ...f, rating: n }))}
                  data-testid={`order-review-star-${item.product_id}-${n}`}
                >
                  <Star size={20} fill={n <= form.rating ? "#c63a2e" : "transparent"} color="#c63a2e" />
                </button>
              ))}
            </div>
            <input
              placeholder="Title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              data-testid={`order-review-title-${item.product_id}`}
              className="w-full bg-transparent border-b border-[#1a1918]/20 focus:border-[#1a1918] outline-none py-2 font-grotesk"
            />
            <textarea
              placeholder="How does it feel?"
              rows={3}
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              data-testid={`order-review-body-${item.product_id}`}
              className="w-full bg-transparent border-b border-[#1a1918]/20 focus:border-[#1a1918] outline-none py-2 font-grotesk resize-none"
            />

            {form.media.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {form.media.map((m, i) => (
                  <div key={i} className="relative aspect-square bg-[#1a1918]/5 overflow-hidden border border-[#1a1918]/10">
                    {m.type === "video" ? (
                      <>
                        <video src={m.url} className="w-full h-full object-cover" muted playsInline />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-6 h-6 rounded-full bg-white/90 flex items-center justify-center">
                            <Play size={10} className="text-[#1a1918] ml-0.5" fill="#1a1918" />
                          </div>
                        </div>
                      </>
                    ) : (
                      <img src={m.url} alt="" className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => setForm((r) => ({ ...r, media: r.media.filter((_, k) => k !== i) }))}
                      className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-1"
                    >
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <label className={`btn-ghost !py-1.5 !px-3 cursor-pointer flex-1 justify-center ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
                <Camera size={12} /> Add photos
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  data-testid={`order-review-photo-input-${item.product_id}`}
                  onChange={(e) => { uploadMedia(e.target.files); e.target.value = ""; }}
                />
              </label>
              <label className={`btn-ghost !py-1.5 !px-3 cursor-pointer flex-1 justify-center ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
                <Video size={12} /> Add video
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  data-testid={`order-review-video-input-${item.product_id}`}
                  onChange={(e) => { uploadMedia(e.target.files); e.target.value = ""; }}
                />
              </label>
              <button
                disabled={saving}
                data-testid={`order-review-submit-${item.product_id}`}
                className="btn-primary !py-1.5 !px-3 justify-center"
              >
                {saving ? "Saving…" : "Post"} <Send size={12} />
              </button>
            </div>
          </motion.form>
        </AnimatePresence>
      )}
    </div>
  );
};

export default OrderReviewForm;
