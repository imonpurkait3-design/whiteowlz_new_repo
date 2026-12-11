import React, { useEffect, useState, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import api from "../lib/api";

const OrderSuccess = () => {
  const [params] = useSearchParams();
  const [status, setStatus] = useState("polling");
  const [order, setOrder] = useState(null);
  const orderId = params.get("order_id");
  const sessionId = params.get("session_id");
  const pollRef = useRef(null);
  const attemptsRef = useRef(0);

  useEffect(() => {
    (async () => {
      if (orderId) {
        try {
          const { data } = await api.get(`/orders/${orderId}`);
          setOrder(data);
        } catch {
          // noop
        }
      }
    })();
  }, [orderId]);

  useEffect(() => {
    if (!sessionId) {
      setStatus("ok");
      return;
    }
    const poll = async () => {
      attemptsRef.current += 1;
      try {
        const { data } = await api.get(`/payments/status/${sessionId}`);
        if (data.payment_status === "paid") {
          setStatus("paid");
          if (data.order_id) {
            const { data: o } = await api.get(`/orders/${data.order_id}`);
            setOrder(o);
          }
          return;
        }
      } catch {
        // noop
      }
      if (attemptsRef.current < 20) {
        pollRef.current = setTimeout(poll, 2500);
      } else {
        setStatus("timeout");
      }
    };
    poll();
    return () => clearTimeout(pollRef.current);
  }, [sessionId]);

  return (
    <div className="pt-40 pb-32 min-h-[70vh]" data-testid="order-success-page">
      <div className="max-w-3xl mx-auto px-6 md:px-10 text-center">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="w-24 h-24 rounded-full mx-auto mb-10 bg-[#c63a2e] text-[#efe5d0] flex items-center justify-center"
        >
          <Check size={44} strokeWidth={1.5} />
        </motion.div>
        <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-4">
          {status === "polling" ? "Confirming your payment…" : "— Order confirmed"}
        </div>
        <h1 className="font-serif-display text-6xl md:text-7xl leading-[0.9] mb-6">
          Your flock <span className="italic text-[#c63a2e]">is stitched.</span>
        </h1>
        <p className="font-grotesk text-lg text-[#1a1918]/70 mb-10">
          We've received your order and the owls are packing it. You'll get an email as soon as it takes flight.
        </p>

        {order && (
          <div className="bg-[#f5efe6] text-left p-8 mb-10">
            <div className="grid grid-cols-2 gap-6 font-grotesk text-sm">
              <div>
                <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-1">Order</div>
                <div>#{order.id.slice(0, 8).toUpperCase()}</div>
              </div>
              <div>
                <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-1">Total</div>
                <div className="tabular-nums">₹{order.total.toFixed(0)}</div>
              </div>
              <div>
                <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-1">Payment</div>
                <div className="capitalize">{order.payment_method} · {order.payment_status}</div>
              </div>
              <div>
                <div className="font-mono-owlz text-[0.62rem] uppercase tracking-[0.3em] text-[#5c564d] mb-1">Ship to</div>
                <div>{order.shipping_info?.city}, {order.shipping_info?.country}</div>
              </div>
            </div>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">Back home</Link>
          <Link to="/account" className="btn-ghost">Your orders</Link>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccess;
