import React, { useRef } from "react";

/**
 * 6-digit numeric OTP input with autofocus, keyboard nav, and paste support.
 * Controlled: pass `value` (a 0-6 char string) and `onChange`.
 */
const OtpInput = ({ value = "", onChange, testid = "otp-inputs", autoFocus = true }) => {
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
    const paste = (e.clipboardData || window.clipboardData)
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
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
          autoFocus={autoFocus && i === 0}
          maxLength={1}
          data-testid={`otp-digit-${i}`}
          className="w-12 h-14 md:w-14 md:h-16 text-center font-serif-display text-3xl bg-transparent border-b-2 border-[#1a1918]/25 focus:border-[#c63a2e] outline-none transition-colors"
        />
      ))}
    </div>
  );
};

export default OtpInput;
