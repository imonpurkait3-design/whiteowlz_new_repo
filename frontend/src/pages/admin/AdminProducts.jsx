import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X, Upload, Link2, GripVertical } from "lucide-react";
import { toast } from "sonner";
import api from "../../lib/api";

const emptyForm = {
  name: "",
  description: "",
  price: 0,
  compare_at_price: "",
  gender: "men",
  category: "tshirts",
  subcategory: "",
  images: [],
  variants: [],
  tags: [],
  featured: false,
  active: true,
};

const AdminProducts = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await api.get("/products?limit=200");
    setProducts(data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  // Body scroll lock when modal open — prevents page fighting with modal scroll
  useEffect(() => {
    if (modalOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [modalOpen]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, images: [], variants: [], tags: [] });
    setModalOpen(true);
  };
  const openEdit = (p) => {
    setEditing(p);
    setForm({
      ...emptyForm,
      ...p,
      compare_at_price: p.compare_at_price ?? "",
      variants: p.variants || [],
      tags: p.tags || [],
      images: p.images || [],
    });
    setModalOpen(true);
  };

  const uploadOne = async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const { data } = await api.post("/upload", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data.url;
  };

  const uploadFiles = async (files) => {
    const list = Array.from(files || []);
    if (list.length === 0) return;
    const toastId = toast.loading(`Uploading ${list.length} image${list.length > 1 ? "s" : ""}...`);
    try {
      const urls = await Promise.all(list.map((f) => uploadOne(f)));
      setForm((f) => ({ ...f, images: [...f.images, ...urls] }));
      toast.success(`${urls.length} image${urls.length > 1 ? "s" : ""} added`, { id: toastId });
    } catch {
      toast.error("Upload failed", { id: toastId });
    }
  };

  const moveImage = (from, to) => {
    setForm((f) => {
      const next = [...f.images];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return { ...f, images: next };
    });
  };

  const addUrl = () => {
    if (!imageUrl) return;
    setForm((f) => ({ ...f, images: [...f.images, imageUrl] }));
    setImageUrl("");
  };

  const addVariant = () => {
    setForm((f) => ({ ...f, variants: [...(f.variants || []), { size: "", color: "", stock: 10 }] }));
  };
  const updateVariant = (i, patch) => {
    setForm((f) => ({
      ...f,
      variants: f.variants.map((v, k) => (k === i ? { ...v, ...patch } : v)),
    }));
  };
  const removeVariant = (i) => {
    setForm((f) => ({ ...f, variants: f.variants.filter((_, k) => k !== i) }));
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      price: Number(form.price),
      compare_at_price: form.compare_at_price ? Number(form.compare_at_price) : null,
      subcategory: form.subcategory || null,
      variants: (form.variants || []).map((v) => ({
        size: v.size || null,
        color: v.color || null,
        stock: Number(v.stock) || 0,
      })),
    };
    try {
      if (editing) {
        await api.patch(`/products/${editing.id}`, payload);
        toast.success("Product updated");
      } else {
        await api.post("/products", payload);
        toast.success("Product created");
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error("Save failed");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    try {
      await api.delete(`/products/${id}`);
      toast.success("Deleted");
      load();
    } catch {
      toast.error("Delete failed");
    }
  };

  return (
    <div data-testid="admin-products-page">
      <div className="flex items-center justify-between mb-10">
        <div>
          <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">— Catalog</div>
          <h1 className="font-serif-display text-5xl">Products.</h1>
        </div>
        <button onClick={openCreate} data-testid="admin-add-product" className="btn-primary">
          <Plus size={16} /> New Product
        </button>
      </div>

      <div className="bg-white/60 backdrop-blur border border-[#1a1918]/10 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 font-grotesk text-sm">Loading…</div>
        ) : products.length === 0 ? (
          <div className="p-16 text-center">
            <p className="font-serif-display text-3xl mb-3">No products yet.</p>
            <button onClick={openCreate} className="btn-primary">Add the first one</button>
          </div>
        ) : (
          <table className="w-full text-sm font-grotesk">
            <thead className="text-left font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] bg-[#f5efe6]">
              <tr>
                <th className="p-4">Image</th>
                <th className="p-4">Name</th>
                <th className="p-4">Category</th>
                <th className="p-4">Price</th>
                <th className="p-4">Featured</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-t border-[#1a1918]/5" data-testid={`admin-product-${p.id}`}>
                  <td className="p-4">
                    <div className="w-12 h-14 bg-[#f5efe6] overflow-hidden">
                      {p.images?.[0] && <img src={p.images[0]} alt="" className="w-full h-full object-cover" />}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-[0.7rem] text-[#5c564d]">{p.gender}</div>
                  </td>
                  <td className="p-4 capitalize">{p.category}{p.subcategory ? ` · ${p.subcategory}` : ""}</td>
                  <td className="p-4 tabular-nums">₹{p.price.toFixed(0)}</td>
                  <td className="p-4">
                    <span className={`inline-block w-2 h-2 rounded-full ${p.featured ? "bg-[#c63a2e]" : "bg-[#1a1918]/20"}`} />
                  </td>
                  <td className="p-4 text-right">
                    <button onClick={() => openEdit(p)} data-testid={`admin-edit-${p.id}`} className="p-2 hover:bg-[#1a1918]/5 rounded" aria-label="Edit"><Pencil size={14} /></button>
                    <button onClick={() => remove(p.id)} data-testid={`admin-delete-${p.id}`} className="p-2 hover:bg-[#1a1918]/5 rounded text-[#c63a2e]" aria-label="Delete"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1a1918]/60 backdrop-blur-sm flex items-center justify-center p-4"
          data-testid="admin-product-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="bg-[#efe5d0] max-w-3xl w-full rounded-lg flex flex-col max-h-[92vh] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-8 py-5 border-b border-[#1a1918]/10 shrink-0">
              <h2 className="font-serif-display text-3xl">{editing ? "Edit product" : "New product"}</h2>
              <button onClick={() => setModalOpen(false)} data-testid="admin-modal-close" className="p-2"><X size={20} /></button>
            </div>
            <form
              onSubmit={save}
              className="flex flex-col flex-1 min-h-0"
              data-testid="admin-product-form"
            >
              <div
                className="flex-1 overflow-y-auto px-8 py-6 space-y-6"
                data-testid="admin-modal-scroll"
              >
                <div className="grid md:grid-cols-2 gap-6">
                  <label className="block">
                    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Name</div>
                    <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="admin-form-name" className="w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-3 font-grotesk" />
                  </label>
                  <label className="block">
                    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Price (₹)</div>
                    <input required type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} data-testid="admin-form-price" className="w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-3 font-grotesk" />
                  </label>
                  <label className="block">
                    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Compare at (₹)</div>
                    <input type="number" step="0.01" value={form.compare_at_price} onChange={(e) => setForm({ ...form, compare_at_price: e.target.value })} className="w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-3 font-grotesk" />
                  </label>
                  <label className="block">
                    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Gender</div>
                    <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full bg-transparent border-b border-[#1a1918]/25 py-3 font-grotesk">
                      <option value="men">Men</option><option value="women">Women</option><option value="unisex">Unisex</option>
                    </select>
                  </label>
                  <label className="block">
                    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Category</div>
                    <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full bg-transparent border-b border-[#1a1918]/25 py-3 font-grotesk">
                      <option value="tshirts">T-Shirts</option>
                      <option value="hoodies">Hoodies</option>
                      <option value="wallets">Wallets</option>
                    </select>
                  </label>
                  <label className="block">
                    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Subcategory</div>
                    <select value={form.subcategory || ""} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} className="w-full bg-transparent border-b border-[#1a1918]/25 py-3 font-grotesk">
                      <option value="">—</option>
                      <option value="oversized">Oversized</option>
                      <option value="gym-fit">Gym Fit</option>
                      <option value="regular-fit">Regular Fit</option>
                    </select>
                  </label>
                </div>

                <label className="block">
                  <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Description</div>
                  <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-transparent border border-[#1a1918]/25 focus:border-[#1a1918] outline-none px-3 py-2 font-grotesk resize-none" />
                </label>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d]">
                      Images {form.images.length > 0 && <span className="text-[#c63a2e]">· {form.images.length}</span>}
                    </div>
                    <span className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.25em] text-[#5c564d]/70">
                      First image is the cover
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mb-3" data-testid="admin-images-grid">
                    {form.images.map((im, i) => (
                      <div key={i} className="relative aspect-square bg-[#f5efe6] overflow-hidden border border-[#1a1918]/10 group" data-testid={`admin-image-${i}`}>
                        <img src={im} alt="" className="w-full h-full object-cover" />
                        {i === 0 && (
                          <div className="absolute top-1 left-1 bg-[#c63a2e] text-[#efe5d0] font-mono-owlz text-[0.55rem] uppercase tracking-[0.2em] px-1.5 py-0.5">
                            Cover
                          </div>
                        )}
                        <div className="absolute top-1 right-1 flex gap-1">
                          {i > 0 && (
                            <button
                              type="button"
                              onClick={() => moveImage(i, i - 1)}
                              className="bg-black/70 text-white rounded-full p-1 hover:bg-black"
                              aria-label="Move up"
                            >
                              <GripVertical size={12} />
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`admin-image-remove-${i}`}
                            onClick={() => setForm({ ...form, images: form.images.filter((_, k) => k !== i) })}
                            className="bg-black/70 text-white rounded-full p-1 hover:bg-black"
                            aria-label="Remove"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <label data-testid="admin-image-upload" className="cursor-pointer btn-ghost !py-2 !px-4">
                      <Upload size={14} /> Upload images
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        data-testid="admin-image-input"
                        onChange={(e) => {
                          uploadFiles(e.target.files);
                          e.target.value = ""; // allow re-selecting same files
                        }}
                      />
                    </label>
                    <div className="flex-1 flex gap-2 min-w-[220px]">
                      <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Paste image URL" className="flex-1 bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-2 font-grotesk text-sm" />
                      <button type="button" onClick={addUrl} className="btn-ghost !py-2 !px-4"><Link2 size={14} /> Add</button>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d]">Variants (size / color / stock)</div>
                    <button type="button" onClick={addVariant} className="text-xs font-grotesk uppercase tracking-[0.2em]">+ Add</button>
                  </div>
                  <div className="space-y-2">
                    {(form.variants || []).map((v, i) => (
                      <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-center">
                        <input placeholder="Size" value={v.size || ""} onChange={(e) => updateVariant(i, { size: e.target.value })} className="bg-transparent border-b border-[#1a1918]/25 py-2 font-grotesk text-sm" />
                        <input placeholder="Color" value={v.color || ""} onChange={(e) => updateVariant(i, { color: e.target.value })} className="bg-transparent border-b border-[#1a1918]/25 py-2 font-grotesk text-sm" />
                        <input placeholder="Stock" type="number" value={v.stock} onChange={(e) => updateVariant(i, { stock: e.target.value })} className="bg-transparent border-b border-[#1a1918]/25 py-2 font-grotesk text-sm" />
                        <button type="button" onClick={() => removeVariant(i)} className="text-[#c63a2e]"><X size={14} /></button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-6 items-center">
                  <label className="inline-flex items-center gap-2 font-grotesk text-sm">
                    <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} data-testid="admin-form-featured" /> Featured
                  </label>
                  <label className="inline-flex items-center gap-2 font-grotesk text-sm">
                    <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 px-8 py-5 border-t border-[#1a1918]/10 bg-[#efe5d0] shrink-0">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost">Cancel</button>
                <button disabled={saving} className="btn-primary" data-testid="admin-form-save">{saving ? "Saving…" : "Save product"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminProducts;
