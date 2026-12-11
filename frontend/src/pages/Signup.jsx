import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import api, { LOGO_URL } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import GoogleSignInButton from "../components/GoogleSignInButton";
import OtpInput from "../components/OtpInput";

const Field = ({ label, ...props }) => (
  <label className="block">
    <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">{label}</div>
    <input
      {...props}
      className="w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-3 font-grotesk"
    />
  </label>
);

const GENDERS = [
  { v: "male", label: "Male" },
  { v: "female", label: "Female" },
  { v: "other", label: "Other" },
  { v: "prefer_not_to_say", label: "Prefer not to say" },
];

const Signup = () => {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    age: "",
    gender: "",
    phone: "",
    email: "",
    address: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState(null); // { challenge_token, email_masked } | null
  const [otp, setOtp] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        age: form.age ? Number(form.age) : null,
        phone: form.phone.trim(),
        gender: form.gender,
        address: form.address.trim(),
      };
      const { data } = await api.post("/auth/register", payload);
      if (data?.requires_verification) {
        setChallenge({
          challenge_token: data.challenge_token,
          email_masked: data.email_masked,
        });
        toast.message("Verification code sent to your email");
      }
    } catch (err) {
      const msg = err.response?.data?.detail || "Could not create account";
      toast.error(typeof msg === "string" ? msg : "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error("Enter the 6-digit code");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/auth/verify-signup-otp", {
        challenge_token: challenge.challenge_token,
        otp,
      });
      if (data?.access_token) {
        localStorage.setItem("owlz_token", data.access_token);
        await refresh();
      }
      toast.success(`Welcome, ${data?.user?.name?.split(" ")[0] || "owl"}`);
      navigate("/account");
    } catch (err) {
      const msg = err.response?.data?.detail || "Verification failed";
      toast.error(typeof msg === "string" ? msg : "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-32 pb-24 flex" data-testid="signup-page">
      <div className="hidden md:block w-1/2 bg-[#1a1918] relative overflow-hidden">
        <img src={LOGO_URL} alt="" className="absolute inset-0 w-full h-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#1a1918]/70 to-[#c63a2e]/30" />
        <div className="relative z-10 p-16 h-full flex flex-col justify-end text-[#efe5d0]">
          <motion.h2
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1 }}
            className="font-serif-display text-6xl leading-[0.95]"
          >
            Grow your <br /><span className="italic text-[#c63a2e]">wingspan.</span>
          </motion.h2>
          <p className="font-grotesk mt-6 opacity-70 max-w-sm">
            Create an account for order tracking, wishlist, faster checkout, and owl-only drops.
          </p>
        </div>
      </div>

      <div className="w-full md:w-1/2 flex items-center justify-center p-8">
        <AnimatePresence mode="wait">
          {!challenge ? (
            <motion.form
              key="details"
              onSubmit={submit}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-md space-y-6"
              data-testid="signup-form"
            >
              <div>
                <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">— Create account</div>
                <h1 className="font-serif-display text-5xl leading-[0.95]">Signup <span className="italic text-[#c63a2e]">now.</span></h1>
              </div>

              <GoogleSignInButton label="Sign up with Google" testid="signup-google-btn" />

              <div className="flex items-center gap-4">
                <span className="flex-1 h-px bg-[#1a1918]/15" />
                <span className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d]">or</span>
                <span className="flex-1 h-px bg-[#1a1918]/15" />
              </div>

              <Field label="Full name" data-testid="signup-name" required value={form.name} onChange={set("name")} />
              <div className="grid grid-cols-2 gap-4">
                <Field label="Age" data-testid="signup-age" type="number" min={13} max={120} required value={form.age} onChange={set("age")} />
                <label className="block">
                  <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Gender</div>
                  <select
                    required
                    value={form.gender}
                    onChange={set("gender")}
                    data-testid="signup-gender"
                    className="w-full bg-transparent border-b border-[#1a1918]/25 focus:border-[#1a1918] outline-none py-3 font-grotesk"
                  >
                    <option value="">— select —</option>
                    {GENDERS.map((g) => <option key={g.v} value={g.v}>{g.label}</option>)}
                  </select>
                </label>
              </div>
              <Field label="Phone number" data-testid="signup-phone" type="tel" required value={form.phone} onChange={set("phone")} />
              <Field label="Email" data-testid="signup-email" type="email" required value={form.email} onChange={set("email")} />
              <label className="block">
                <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-2">Delivery address</div>
                <textarea
                  required rows={2}
                  value={form.address}
                  onChange={set("address")}
                  data-testid="signup-address"
                  className="w-full bg-transparent border border-[#1a1918]/25 focus:border-[#1a1918] outline-none px-3 py-2 font-grotesk resize-none"
                />
              </label>
              <Field label="Password" data-testid="signup-password" type="password" minLength={6} required value={form.password} onChange={set("password")} />

              <button disabled={loading} data-testid="signup-submit" className="btn-primary w-full justify-center">
                {loading ? "Sending code…" : "Signup / Register"} <ArrowRight size={16} />
              </button>
              <p className="font-grotesk text-sm text-[#5c564d]">
                Already have an account? <Link to="/login" className="underline text-[#1a1918]">Sign in →</Link>
              </p>
            </motion.form>
          ) : (
            <motion.form
              key="verify"
              onSubmit={verify}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-md space-y-8"
              data-testid="signup-verify-form"
            >
              <button
                type="button"
                onClick={() => { setChallenge(null); setOtp(""); }}
                data-testid="signup-verify-back"
                className="inline-flex items-center gap-2 font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] hover:text-[#1a1918]"
              >
                <ArrowLeft size={12} /> Edit details
              </button>
              <div>
                <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3 flex items-center gap-2">
                  <ShieldCheck size={14} className="text-[#c63a2e]" /> Verify your email
                </div>
                <h1 className="font-serif-display text-5xl leading-[0.95]">
                  Almost <span className="italic text-[#c63a2e]">there.</span>
                </h1>
                <p className="font-grotesk text-sm text-[#5c564d] mt-3">
                  We sent a 6-digit code to{" "}
                  <span className="text-[#1a1918] font-medium" data-testid="signup-verify-masked-email">
                    {challenge.email_masked}
                  </span>. Enter it to finish creating your account.
                </p>
              </div>
              <OtpInput value={otp} onChange={setOtp} testid="signup-verify-otp" />
              <button
                disabled={loading || otp.length !== 6}
                data-testid="signup-verify-submit"
                className="btn-primary w-full justify-center"
              >
                {loading ? "Verifying…" : "Verify & create account"}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Signup;
