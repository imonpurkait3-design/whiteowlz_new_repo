import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { LOGO_URL } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import OtpInput from "../../components/OtpInput";

const AdminLogin = () => {
  const { login, verifyTwoFactor } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [challenge, setChallenge] = useState(null);
  const [otp, setOtp] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);

  const finish = (user) => {
    if (user.role !== "admin") {
      toast.error("This account is not an admin");
      return;
    }
    toast.success("Welcome back, admin");
    navigate("/admin");
  };

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await login(username, password);
      if (result && result.requires_2fa) {
        setChallenge({
          challenge_token: result.challenge_token,
          email_masked: result.email_masked,
        });
        toast.message("Verification code sent to your email");
      } else {
        finish(result);
      }
    } catch (err) {
      toast.error("Invalid credentials");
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
      const user = await verifyTwoFactor(challenge.challenge_token, otp, rememberDevice);
      finish(user);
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
    <div className="min-h-screen grid md:grid-cols-2 bg-[#1a1918] text-[#efe5d0]" data-testid="admin-login-page">
      <div className="relative hidden md:block overflow-hidden">
        <img src={LOGO_URL} alt="" className="absolute inset-0 w-full h-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-[#1a1918]/60" />
        <div className="relative z-10 h-full p-16 flex flex-col justify-between">
          <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] opacity-70">
            White Owlz · Control
          </div>
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1 }}
            className="font-serif-display text-7xl leading-[0.9]"
          >
            The <br /><span className="italic text-[#c63a2e]">watchtower.</span>
          </motion.h1>
        </div>
      </div>

      <div className="flex items-center justify-center p-8">
        <AnimatePresence mode="wait">
          {!challenge ? (
            <motion.form
              key="creds"
              onSubmit={submit}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-md space-y-8"
              data-testid="admin-login-form"
            >
              <div>
                <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] opacity-70 mb-3">— Admin only</div>
                <h2 className="font-serif-display text-5xl">Sign in.</h2>
              </div>
              <label className="block">
                <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] opacity-70 mb-2">Username or email</div>
                <input
                  required value={username} onChange={(e) => setUsername(e.target.value)} data-testid="admin-username"
                  className="w-full bg-transparent border-b border-[#efe5d0]/30 focus:border-[#efe5d0] outline-none py-3 font-grotesk"
                />
              </label>
              <label className="block">
                <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] opacity-70 mb-2">Password</div>
                <input
                  required type="password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="admin-password"
                  className="w-full bg-transparent border-b border-[#efe5d0]/30 focus:border-[#efe5d0] outline-none py-3 font-grotesk"
                />
              </label>
              <button disabled={loading} className="btn-primary w-full justify-center" data-testid="admin-login-submit">
                {loading ? "Signing in…" : "Enter"}
              </button>
              <div className="flex items-center justify-between">
                <p className="text-xs opacity-60 font-mono-owlz uppercase tracking-[0.2em]">
                  Admin access only
                </p>
                <Link
                  to="/forgot-password"
                  data-testid="admin-forgot-link"
                  className="text-xs font-mono-owlz uppercase tracking-[0.2em] text-[#c63a2e] hover:text-[#efe5d0] transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <Link to="/" className="block text-xs opacity-60 hover:opacity-100 underline">← Back to storefront</Link>
            </motion.form>
          ) : (
            <motion.form
              key="twofa"
              onSubmit={submitOtp}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-md space-y-8"
              data-testid="admin-2fa-form"
            >
              <button
                type="button"
                onClick={cancel2FA}
                data-testid="admin-2fa-back"
                className="inline-flex items-center gap-2 font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] opacity-70 hover:opacity-100"
              >
                <ArrowLeft size={12} /> Back
              </button>

              <div>
                <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] opacity-70 mb-3 flex items-center gap-2">
                  <ShieldCheck size={14} className="text-[#c63a2e]" /> Two-step verification
                </div>
                <h2 className="font-serif-display text-5xl leading-[0.95]">
                  One more <span className="italic text-[#c63a2e]">key.</span>
                </h2>
                <p className="font-grotesk text-sm opacity-70 mt-3">
                  Enter the 6-digit code we sent to{" "}
                  <span className="text-[#efe5d0] font-medium" data-testid="admin-2fa-masked-email">
                    {challenge.email_masked}
                  </span>. Expires in 5 minutes.
                </p>
              </div>

              <div className="[&_input]:!text-[#efe5d0] [&_input]:!border-[#efe5d0]/30">
                <OtpInput value={otp} onChange={setOtp} testid="admin-2fa-otp" />
              </div>

              <label className="flex items-center gap-3 font-grotesk text-sm opacity-80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  data-testid="admin-2fa-remember"
                  className="w-4 h-4 accent-[#c63a2e]"
                />
                Trust this device for 30 days
              </label>

              <button
                disabled={loading || otp.length !== 6}
                data-testid="admin-2fa-submit"
                className="btn-primary w-full justify-center"
              >
                {loading ? "Verifying…" : "Verify & enter"}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AdminLogin;
