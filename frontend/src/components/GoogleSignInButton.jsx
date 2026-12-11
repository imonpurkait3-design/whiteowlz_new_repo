import React from "react";
import { useAuth } from "../context/AuthContext";

/**
 * Emergent-managed Google Auth trigger button.
 * REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
 */
const GoogleSignInButton = ({ label = "Continue with Google", testid = "google-signin-btn" }) => {
  const { googleSignIn } = useAuth();
  return (
    <button
      type="button"
      onClick={googleSignIn}
      data-testid={testid}
      className="w-full inline-flex items-center justify-center gap-3 py-3 px-5 rounded-full border border-[#1a1918]/25 bg-white hover:bg-[#1a1918] hover:text-[#efe5d0] hover:border-[#1a1918] transition-colors duration-300 font-grotesk font-bold text-[0.85rem] tracking-[0.05em]"
    >
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
        <path
          fill="#FFC107"
          d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.9 6.1 29.7 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z"
        />
        <path
          fill="#FF3D00"
          d="M6.3 14.7l6.6 4.8C14.6 15.7 18.9 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.9 6.1 29.7 4 24 4 16.4 4 9.9 8.3 6.3 14.7z"
        />
        <path
          fill="#4CAF50"
          d="M24 44c5.6 0 10.7-2.1 14.5-5.6l-6.7-5.5c-2.1 1.4-4.8 2.1-7.8 2.1-5.3 0-9.7-3.4-11.3-8l-6.6 5.1C9.7 39.7 16.3 44 24 44z"
        />
        <path
          fill="#1976D2"
          d="M43.6 20.5H42V20H24v8h11.3c-.7 2-2.1 3.8-3.9 5l6.7 5.5c-.5.5 7.9-5.7 7.9-14.5 0-1.3-.1-2.4-.4-3.5z"
        />
      </svg>
      {label}
    </button>
  );
};

export default GoogleSignInButton;
