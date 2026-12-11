import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { LOGO_URL } from "../lib/api";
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

const Login = () => {
  const { login, verifyTwoFactor } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();
  const from = loc.state?.from || "/account";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // 2FA state
  const [challenge, setChallenge] = useState(null); // { challenge_token, email_masked } | null
  const [otp, setOtp] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await login(email, password);
      if (result && result.requires_2fa) {
        setChallenge({
          challenge_token: result.challenge_token,
          email_masked: result.email_masked,
        });
        toast.message("Verification code sent to your email");
      } else {
        toast.success("Welcome back");
        navigate(from);
      }
    } catch (err) {
      const msg = err.response?.data?.detail || "Invalid credentials";
      toast.error(typeof msg === "string" ? msg : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const submitOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error("Enter the 6-digit code");
      return;
    }
    setLoading(true);
    try {
      await verifyTwoFactor(challenge.challenge_token, otp, rememberDevice);
      toast.success("Welcome back");
      navigate(from);
    } catch (err) {
      const msg = err.response?.data?.detail || "Verification failed";
      toast.error(typeof msg === "string" ? msg : "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const cancel2FA = () => {
    setChallenge(null);
    setOtp("");
    setPassword("");
  };

  return (
    <div className="min-h-screen pt-32 pb-24 flex" data-testid="login-page">
      <div className="hidden md:block w-1/2 bg-[#c63a2e] relative overflow-hidden">
        <img src={LOGO_URL} alt="" className="absolute inset-0 w-full h-full object-cover opacity-90" />
        <div className="absolute inset-0 bg-[#c63a2e]/40" />
        <div className="relative z-10 p-16 h-full flex flex-col justify-end text-[#efe5d0]">
          <motion.h2
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1 }}
            className="font-serif-display text-6xl leading-[0.95]"
          >
            The nest <br /><span className="italic">is warm.</span>
          </motion.h2>
          <p className="font-grotesk mt-6 opacity-80 max-w-sm">
            Sign in to track flights, save wings, and unlock owl-only drops.
          </p>
        </div>
      </div>

      <div className="w-full md:w-1/2 flex items-center justify-center p-8">
        <AnimatePresence mode="wait">
          {!challenge ? (
            <motion.form
              key="credentials"
              onSubmit={submit}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-md space-y-8"
              data-testid="login-form"
            >
              <div>
                <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3">— Sign in</div>
                <h1 className="font-serif-display text-5xl leading-[0.95]">Welcome, <span className="italic text-[#c63a2e]">owl.</span></h1>
              </div>

              <GoogleSignInButton testid="login-google-btn" />

              <div className="flex items-center gap-4">
                <span className="flex-1 h-px bg-[#1a1918]/15" />
                <span className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d]">or</span>
                <span className="flex-1 h-px bg-[#1a1918]/15" />
              </div>

              <Field label="Email or Username" data-testid="login-email" type="text" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <Field label="Password" data-testid="login-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              <div className="flex justify-end -mt-4">
                <Link
                  to="/forgot-password"
                  data-testid="login-forgot-link"
                  className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.25em] text-[#c63a2e] hover:text-[#1a1918] transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              {/* Signup button placed just above Sign-in per user request */}
              <Link
                to="/signup"
                data-testid="login-signup-cta"
                className="btn-ghost w-full justify-center"
              >
                Signup / Register
              </Link>
              <button disabled={loading} data-testid="login-submit" className="btn-primary w-full justify-center">
                {loading ? "Signing in…" : "Sign in"}
              </button>
              <p className="font-grotesk text-sm text-[#5c564d]">
                No account? <Link to="/signup" className="underline text-[#1a1918]">Signup / Register →</Link>
              </p>
            </motion.form>
          ) : (
            <motion.form
              key="twofa"
              onSubmit={submitOtp}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-md space-y-8"
              data-testid="login-2fa-form"
            >
              <button
                type="button"
                onClick={cancel2FA}
                data-testid="login-2fa-back"
                className="inline-flex items-center gap-2 font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] hover:text-[#1a1918]"
              >
                <ArrowLeft size={12} /> Back
              </button>

              <div>
                <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-3 flex items-center gap-2">
                  <ShieldCheck size={14} className="text-[#c63a2e]" /> Two-step verification
                </div>
                <h1 className="font-serif-display text-5xl leading-[0.95]">
                  One more <span className="italic text-[#c63a2e]">key.</span>
                </h1>
                <p className="font-grotesk text-sm text-[#5c564d] mt-3">
                  Enter the 6-digit code we sent to{" "}
                  <span className="text-[#1a1918] font-medium" data-testid="login-2fa-masked-email">
                    {challenge.email_masked}
                  </span>
                  . It expires in 5 minutes.
                </p>
              </div>

              <OtpInput value={otp} onChange={setOtp} testid="login-2fa-otp" />

              <label className="flex items-center gap-3 font-grotesk text-sm text-[#5c564d] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  data-testid="login-2fa-remember"
                  className="w-4 h-4 accent-[#c63a2e]"
                />
                Trust this device for 30 days
              </label>

              <button
                disabled={loading || otp.length !== 6}
                data-testid="login-2fa-submit"
                className="btn-primary w-full justify-center"
              >
                {loading ? "Verifying…" : "Verify & sign in"}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Login;
