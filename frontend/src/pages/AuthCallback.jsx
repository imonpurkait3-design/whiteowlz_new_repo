import React, { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import api, { LOGO_URL } from "../lib/api";
import { useAuth } from "../context/AuthContext";

/**
 * Emergent-managed Google Auth callback.
 * REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
 * Reads session_id from the URL fragment, exchanges it via backend,
 * stores JWT + user, then routes into /account.
 */
const AuthCallback = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { refresh } = useAuth();
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const hash = location.hash || window.location.hash || "";
    const match = hash.match(/session_id=([^&]+)/);
    if (!match) {
      navigate("/login", { replace: true });
      return;
    }
    const sessionId = decodeURIComponent(match[1]);

    (async () => {
      try {
        const { data } = await api.post(
          "/auth/session",
          {},
          { headers: { "X-Session-ID": sessionId } }
        );
        if (data?.access_token) {
          localStorage.setItem("owlz_token", data.access_token);
        }
        await refresh();
        // Clear hash from URL
        window.history.replaceState(null, "", "/account");
        toast.success(`Welcome, ${data?.user?.name?.split(" ")[0] || "owl"}`);
        navigate("/account", { replace: true });
      } catch (err) {
        const msg = err.response?.data?.detail || "Google sign-in failed";
        toast.error(typeof msg === "string" ? msg : "Sign-in failed");
        navigate("/login", { replace: true });
      }
    })();
  }, [location.hash, navigate, refresh]);

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-[#efe5d0]"
      data-testid="auth-callback"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <motion.img
          src={LOGO_URL}
          alt=""
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 2.4, ease: "linear" }}
          className="w-16 h-16 rounded-full object-cover mx-auto mb-6 opacity-80"
        />
        <div className="font-mono-owlz font-bold text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d]">
          — Landing the flight
        </div>
        <div className="font-serif-display text-3xl mt-3">
          Signing you in<span className="italic text-[#c63a2e]">…</span>
        </div>
      </motion.div>
    </div>
  );
};

export default AuthCallback;
