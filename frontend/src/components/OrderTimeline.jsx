import React from "react";
import { motion } from "framer-motion";
import { Check, PackageCheck, Truck, MapPin, PackageOpen, Package } from "lucide-react";

const iconFor = (key) => {
  switch (key) {
    case "placed":            return Package;
    case "confirmed":         return PackageCheck;
    case "shipped":           return Truck;
    case "out_for_delivery":  return MapPin;
    case "delivered":         return PackageOpen;
    default:                  return Check;
  }
};

const fmtDate = (iso) => {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { day: "2-digit", month: "short" });
  } catch {
    return iso;
  }
};

/**
 * Visual 5-stop delivery tracker. Expects `timeline` from GET /orders payload:
 * { stages: [{key, label, state, eta}], current_index, cancelled, delivery_eta }
 */
const OrderTimeline = ({ timeline, testid = "order-timeline" }) => {
  if (!timeline?.stages?.length) return null;
  const stages = timeline.stages;
  const currentIndex = timeline.current_index ?? 0;
  const cancelled = timeline.cancelled;

  // Progress bar fill: percent of segment between step 0 and step (n-1)
  const totalSegments = Math.max(1, stages.length - 1);
  const filledSegments = cancelled ? 0 : Math.min(currentIndex, totalSegments);
  const fillPct = (filledSegments / totalSegments) * 100;

  return (
    <div
      data-testid={testid}
      className="mt-5 pt-5 border-t border-[#1a1918]/10 relative"
    >
      <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
        <div className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.3em] text-[#5c564d]">
          — Delivery timeline
        </div>
        {!cancelled && (
          <div className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.25em]">
            <span className="text-[#5c564d]">ETA · </span>
            <span className="text-[#c63a2e]">{fmtDate(timeline.delivery_eta)}</span>
          </div>
        )}
      </div>

      <div className="relative">
        {/* Rails */}
        <div className="absolute left-4 right-4 top-4 h-[2px] bg-[#1a1918]/10 rounded-full" />
        <motion.div
          data-testid={`${testid}-progress`}
          className="absolute left-4 top-4 h-[2px] rounded-full bg-[#c63a2e]"
          initial={{ width: 0 }}
          animate={{ width: `calc(${fillPct}% - ${fillPct === 0 ? 0 : 32}px)` }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
        />

        {/* Steps */}
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${stages.length}, 1fr)` }}>
          {stages.map((s, i) => {
            const Icon = iconFor(s.key);
            const done = s.state === "done";
            const current = s.state === "current";
            return (
              <div
                key={s.key}
                data-testid={`${testid}-step-${s.key}`}
                className="flex flex-col items-center text-center"
              >
                <motion.div
                  initial={{ scale: 0.6, opacity: 0.4 }}
                  animate={{ scale: current ? 1.05 : 1, opacity: 1 }}
                  transition={{ delay: i * 0.06, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center border-2 ${
                    done
                      ? "bg-[#c63a2e] border-[#c63a2e] text-[#efe5d0]"
                      : current
                      ? "bg-[#efe5d0] border-[#c63a2e] text-[#c63a2e] ring-4 ring-[#c63a2e]/15"
                      : "bg-[#efe5d0] border-[#1a1918]/20 text-[#1a1918]/35"
                  }`}
                >
                  {done ? <Check size={14} strokeWidth={3} /> : <Icon size={13} />}
                </motion.div>
                <div
                  className={`mt-2 font-grotesk text-[10px] md:text-[11px] leading-tight ${
                    done || current ? "text-[#1a1918] font-medium" : "text-[#1a1918]/45"
                  }`}
                >
                  {s.label}
                </div>
                <div
                  className={`font-mono-owlz text-[9px] uppercase tracking-[0.2em] mt-0.5 ${
                    done || current ? "text-[#c63a2e]" : "text-[#1a1918]/30"
                  }`}
                >
                  {fmtDate(s.eta)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {cancelled && (
        <div className="mt-4 text-center font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#c63a2e]">
          Cancelled
        </div>
      )}
    </div>
  );
};

export default OrderTimeline;
