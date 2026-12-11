import axios from "axios";

const configuredBackendUrl = process.env.REACT_APP_BACKEND_URL;
const developmentBackendUrl = "http://127.0.0.1:8000";

export const BACKEND_URL = (
  configuredBackendUrl ||
  (process.env.NODE_ENV === "development" ? developmentBackendUrl : "")
).replace(/\/$/, "");
export const API_BASE = `${BACKEND_URL}/api`;

const api = axios.create({ baseURL: API_BASE, withCredentials: true });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("owlz_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;

export const LOGO_URL =
  "https://customer-assets-gfyr7b9c.emergentagent.net/job_c2efab56-02ee-453a-83f9-fdd8a58babe9/artifacts/2q40jpp5_WhatsApp%20Image%202026-08-15%20at%201.08.20%20PM.jpeg";

// Bold graffiti-style hero mark — used ONLY in the home hero watermark
// (has visible eyes + spread wings for the blink + wave animations)
export const HERO_LOGO_URL =
  "https://customer-assets-wrfwihn1.emergentagent.net/job_owlz-store/artifacts/uyure9gg_logo.jpg";

// Blink sprite sequence — open → closing → shut → reopening → open again
// Sourced from the 5 hand-drawn frames the brand supplied (PNG, transparent).
export const HERO_BLINK_FRAMES = [
  "https://customer-assets-wrfwihn1.emergentagent.net/job_owlz-store/artifacts/fdittdus_frame_000025.png",
  "https://customer-assets-wrfwihn1.emergentagent.net/job_owlz-store/artifacts/pa57kaes_frame_000026.png",
  "https://customer-assets-wrfwihn1.emergentagent.net/job_owlz-store/artifacts/wz7613fs_frame_000027.png",
  "https://customer-assets-wrfwihn1.emergentagent.net/job_owlz-store/artifacts/nrp6gg1o_frame_000032.png",
  "https://customer-assets-wrfwihn1.emergentagent.net/job_owlz-store/artifacts/7rxphken_frame_000034.png",
];
