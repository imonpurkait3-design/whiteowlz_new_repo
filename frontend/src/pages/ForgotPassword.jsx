import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Mail, KeyRound, Lock, RefreshCw } from "lucide-react";
import api, { LOGO_URL } from "../lib/api";

const RESEND_COOLDOWN = 60;

const Step = ({ label, active, done, n }) => (
  <div className="flex items-center gap-2 flex-1">
    <div
      className={`w-7 h-7 rounded-full flex items-center justify-center font-mono-owlz text-[0.7rem] transition-colors ${
        done
          ? "bg-[#c63a2e] text-[#efe5d0]"
          : active
          ? "bg-[#1a1918] text-[#efe5d0]"
          : "bg-[#1a1918]/10 text-[#1a1918]/50"
      }`}
    >
      {n}
    </div>
    <div
      className={`font-mono-owlz text-[0.6rem] uppercase tracking-[0.25em] ${
        active || done ? "text-[#1a1918]" : "text-[#1a1918]/40"
      }`}
    >
      {label}
    </div>
  </div>
);

const OtpInput = ({ value, onChange, testid }) => {
  const inputs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  const setDigit = (i, d) => {
    const clean = d.replace(/\D/g, "").slice(0, 1);
    const next = digits.slice();
    next[i] = clean;
    onChange(next.join(""));
    if (clean && i < 5) inputs.current[i + 1]?.focus();
  };

  const onKey = (i, e) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) inputs.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < 5) inputs.current[i + 1]?.focus();
  };

  const onPaste = (e) => {
    const paste = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, 6);
    if (paste) {
      e.preventDefault();
      onChange(paste.padEnd(6, "").slice(0, 6));
      inputs.current[Math.min(paste.length, 5)]?.focus();
    }
  };

  return (
    <div className="flex gap-3 justify-center" data-testid={testid}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (inputs.current[i] = el)}
          value={d}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => onKey(i, e)}
          onPaste={onPaste}
          inputMode="numeric"
          maxLength={1}
          data-testid={`otp-digit-${i}`}
          className="w-12 h-14 md:w-14 md:h-16 text-center font-serif-display text-3xl bg-transparent border-b-2 border-[#1a1918]/25 focus:border-[#c63a2e] outline-none transition-colors"
        />
      ))}
    </div>
  );
};

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1 email, 2 otp, 3 new-password
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const requestOtp = async (e) => {
    e?.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/forgot-password", { email: email.trim().toLowerCase() });
      toast.success("If that email exists, a code has been sent.");
      setCooldown(RESEND_COOLDOWN);
      setStep(2);
    } catch (err) {
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Could not send code");
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e) => {
    e?.preventDefault();
    if (otp.length !== 6) {
      toast.error("Enter the 6-digit code");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/auth/verify-otp", {
        email: email.trim().toLowerCase(),
        otp,
      });
      setResetToken(data.reset_token);
      toast.success("Code verified");
      setStep(3);
    } catch (err) {
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Invalid or expired code");
    } finally {
      setLoading(false);
    }
  };

  const setNewPassword = async (e) => {
    e?.preventDefault();
    if (pwd.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (pwd !== pwd2) {
      toast.error("Passwords don't match");
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { reset_token: resetToken, new_password: pwd });
      toast.success("Password updated. Please sign in.");
      navigate("/login");
    } catch (err) {
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#efe5d0] flex" data-testid="forgot-password-page">
      <div className="hidden md:block w-1/2 bg-[#1a1918] relative overflow-hidden">
        <img src={LOGO_URL} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#1a1918]/60 via-transparent to-[#c63a2e]/30" />
        <div className="relative z-10 p-16 h-full flex flex-col justify-end text-[#efe5d0]">
          <motion.h2
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1 }}
            className="font-serif-display text-6xl leading-[0.95]"
          >
            Forgot the key? <br />
            <span className="italic text-[#c63a2e]">We'll cut a new one.</span>
          </motion.h2>
          <p className="font-grotesk mt-6 opacity-70 max-w-sm">
            Enter your email, verify a one-time code from your inbox, and set a fresh password.
          </p>
        </div>
      </div>

      <div className="w-full md:w-1/2 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 font-mono-owlz text-[0.65rem] uppercase tracking-[0.3em] text-[#5c564d] hover:text-[#1a1918] mb-8"
            data-testid="back-to-login"
          >
            <ArrowLeft size={12} /> Back to sign in
          </Link>

          <div className="flex items-center gap-3 mb-10">
            <Step n={1} label="Email" active={step === 1} done={step > 1} />
            <div className="w-6 h-px bg-[#1a1918]/15" />
            <Step n={2} label="Verify" active={step === 2} done={step > 2} />
            <div className="w-6 h-px bg-[#1a1918]/15" />
            <Step n={3} label="Reset" active={step === 3} done={false} />
          </div>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.form
                key="s1"
                onSubmit={requestOtp}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
                data-testid="step-email"
              >
                <div>
                  <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
                    — Reset password
                  </div>
                  <h1 className="font-serif-display text-5xl leading-[0.95]">
                    Which nest, <span className="italic text-[#c63a2e]">owl?</span>
                  </h1>
                </div>
                <label className="block">
                  <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2 flex items-center gap-2">
                    <Mail size={12} /> Email address
                  </div>
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    data-testid="forgot-email-input"
                    className="w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-3 font-grotesk"
                    placeholder="you@whiteowlz.com"
                  />
                </label>
                <button
                  disabled={loading}
                  data-testid="forgot-send-otp"
                  className="btn-primary w-full justify-center"
                >
                  {loading ? "Sending…" : "Send code"} <ArrowRight size={16} />
                </button>
                <p className="font-grotesk text-sm text-[#5c564d]">
                  Remembered it?{" "}
                  <Link to="/login" className="underline text-[#1a1918]">
                    Sign in
                  </Link>
                </p>
              </motion.form>
            )}

            {step === 2 && (
              <motion.form
                key="s2"
                onSubmit={verifyOtp}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
                data-testid="step-otp"
              >
                <div>
                  <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
                    — Enter the code
                  </div>
                  <h1 className="font-serif-display text-5xl leading-[0.95]">
                    Check the <span className="italic text-[#c63a2e]">inbox.</span>
                  </h1>
                  <p className="font-grotesk text-[#5c564d] mt-3 text-sm">
                    We sent a 6-digit code to <span className="text-[#1a1918] font-medium">{email}</span>.
                    It expires in 10 minutes.
                  </p>
                </div>

                <div className="flex items-center gap-2 mb-2">
                  <KeyRound size={14} className="text-[#c63a2e]" />
                  <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d]">
                    Verification code
                  </div>
                </div>
                <OtpInput value={otp} onChange={setOtp} testid="otp-inputs" />

                <button
                  disabled={loading || otp.length !== 6}
                  data-testid="forgot-verify-otp"
                  className="btn-primary w-full justify-center"
                >
                  {loading ? "Verifying…" : "Verify code"} <ArrowRight size={16} />
                </button>

                <div className="flex items-center justify-between text-sm">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.25em] text-[#5c564d] hover:text-[#1a1918]"
                    data-testid="forgot-change-email"
                  >
                    <ArrowLeft size={12} className="inline mr-1" /> Change email
                  </button>
                  <button
                    type="button"
                    onClick={requestOtp}
                    disabled={cooldown > 0 || loading}
                    data-testid="forgot-resend-otp"
                    className="font-mono-owlz text-[0.65rem] uppercase tracking-[0.25em] text-[#c63a2e] hover:underline disabled:text-[#5c564d] disabled:no-underline inline-flex items-center gap-1"
                  >
                    <RefreshCw size={12} />
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                  </button>
                </div>
              </motion.form>
            )}

            {step === 3 && (
              <motion.form
                key="s3"
                onSubmit={setNewPassword}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
                data-testid="step-reset"
              >
                <div>
                  <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">
                    — Set new password
                  </div>
                  <h1 className="font-serif-display text-5xl leading-[0.95]">
                    Cut the <span className="italic text-[#c63a2e]">new key.</span>
                  </h1>
                </div>

                <label className="block">
                  <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2 flex items-center gap-2">
                    <Lock size={12} /> New password
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoFocus
                    value={pwd}
                    onChange={(e) => setPwd(e.target.value)}
                    data-testid="forgot-new-password"
                    className="w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-3 font-grotesk"
                  />
                </label>
                <label className="block">
                  <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2 flex items-center gap-2">
                    <Lock size={12} /> Confirm password
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={pwd2}
                    onChange={(e) => setPwd2(e.target.value)}
                    data-testid="forgot-confirm-password"
                    className="w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-3 font-grotesk"
                  />
                </label>
                <button
                  disabled={loading}
                  data-testid="forgot-submit-reset"
                  className="btn-primary w-full justify-center"
                >
                  {loading ? "Saving…" : "Save new password"} <ArrowRight size={16} />
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
