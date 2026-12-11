import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingBag, Heart, User, Menu, X, Search } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { LOGO_URL } from "../lib/api";
import SearchOverlay from "./SearchOverlay";

const NAV = [
  { label: "Men", to: "/shop/men" },
  { label: "Women", to: "/shop/women" },
  { label: "Wallets", to: "/shop/wallets" },
  { label: "About", to: "/about" },
  { label: "Uniqueness", to: "/uniqueness" },
  { label: "Testimonials", to: "/testimonials" },
  { label: "Manifesto", to: "/#manifesto" },
];

export const Header = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { totals, setDrawerOpen } = useCart();
  const { user } = useAuth();
  const loc = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [loc.pathname]);

  return (
    <>
    <motion.header
      initial={{ y: -30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, delay: 0.2 }}
      data-testid="site-header"
      className="fixed top-0 left-0 right-0 z-50 bg-[#efe5d0] border-b border-[#1a1918]/10"
    >
      <div className="max-w-[1600px] mx-auto flex items-center justify-between px-6 md:px-10 py-4">
        <Link
          to="/"
          data-testid="header-logo-link"
          className="flex items-center gap-3"
        >
          <img
            src={LOGO_URL}
            alt="White Owlz"
            className="w-10 h-10 rounded-full object-cover"
          />
          <div className="hidden md:flex flex-col leading-none">
            <span className="font-serif-display font-bold text-[1.35rem]">White Owlz</span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-7">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              data-testid={`nav-${n.label.toLowerCase()}`}
              className="kinetic-link font-grotesk font-bold text-[0.82rem] uppercase tracking-[0.18em] text-[#1a1918]"
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3 md:gap-5">
          <button
            onClick={() => setSearchOpen(true)}
            data-testid="header-search-button"
            aria-label="Search"
            className="inline-flex"
          >
            <Search size={18} />
          </button>
          <Link
            to={user ? "/account" : "/login"}
            data-testid="header-account"
            className="hidden md:inline-flex items-center gap-2 font-grotesk font-bold text-[0.75rem] uppercase tracking-[0.2em]"
          >
            <User size={16} />
            {user ? user.name?.split(" ")[0] : "Sign in"}
          </Link>
          <Link
            to="/wishlist"
            data-testid="header-wishlist"
            className="hidden md:inline-flex"
            aria-label="Wishlist"
          >
            <Heart size={18} />
          </Link>
          <button
            onClick={() => setDrawerOpen(true)}
            data-testid="header-cart-button"
            className="relative inline-flex items-center gap-2 font-grotesk font-bold text-[0.75rem] uppercase tracking-[0.2em]"
          >
            <ShoppingBag size={18} />
            <span className="tabular-nums">({totals.count})</span>
          </button>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            data-testid="header-mobile-toggle"
            className="md:hidden"
            aria-label="Menu"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden overflow-hidden bg-[#efe5d0] border-t border-[#1a1918]/10"
          >
            <div className="px-6 py-6 flex flex-col gap-5">
              {NAV.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  data-testid={`mobile-nav-${n.label.toLowerCase()}`}
                  className="font-serif-display text-3xl"
                >
                  {n.label}
                </Link>
              ))}
              <div className="pt-4 border-t border-[#1a1918]/10 flex gap-6 font-grotesk uppercase text-xs tracking-widest">
                <Link to={user ? "/account" : "/login"}>{user ? "Account" : "Sign in"}</Link>
                <Link to="/wishlist">Wishlist</Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
    <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
};

export default Header;
