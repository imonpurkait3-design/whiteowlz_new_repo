import React from "react";
import { Link } from "react-router-dom";
import { Phone, Mail } from "lucide-react";
import { LOGO_URL } from "../lib/api";

export const Footer = () => (
  <footer
    data-testid="site-footer"
    className="mt-32 bg-[#1a1918] text-[#efe5d0] relative"
  >
    <div className="max-w-[1600px] mx-auto px-6 md:px-10 py-20 grid md:grid-cols-4 gap-14">
      <div className="md:col-span-2">
        <div className="flex items-center gap-4 mb-8">
          <img
            src={LOGO_URL}
            alt="White Owlz"
            className="w-14 h-14 rounded-full object-cover"
          />
          <span className="font-serif-display text-3xl">White Owlz</span>
        </div>
        <p className="font-serif-display text-4xl md:text-5xl leading-[1.05] max-w-xl">
          Streetwear for the ones who see in the dark.
        </p>

        <div className="mt-10 pt-8 border-t border-[#efe5d0]/10">
          <div
            data-testid="footer-support-block"
            className="font-mono-owlz font-bold text-[0.68rem] tracking-[0.3em] uppercase text-[#efe5d0]/60 mb-5"
          >
            Customer care · 24×7
          </div>
          <div className="flex flex-col sm:flex-row gap-6 sm:gap-10">
            <a
              href="tel:+919748400395"
              data-testid="footer-support-phone"
              className="flex items-center gap-3 group"
            >
              <span className="w-10 h-10 rounded-full bg-[#c63a2e] text-[#efe5d0] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Phone size={16} />
              </span>
              <span>
                <div className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.3em] text-[#efe5d0]/50">
                  Call us
                </div>
                <div className="font-grotesk text-[0.95rem] group-hover:text-[#c63a2e] transition-colors">
                  +91 97484 00395
                </div>
              </span>
            </a>
            <a
              href="mailto:contact@whiteowlz.com"
              data-testid="footer-support-email"
              className="flex items-center gap-3 group"
            >
              <span className="w-10 h-10 rounded-full bg-[#c63a2e] text-[#efe5d0] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Mail size={16} />
              </span>
              <span>
                <div className="font-mono-owlz text-[0.6rem] uppercase tracking-[0.3em] text-[#efe5d0]/50">
                  Write to us
                </div>
                <div className="font-grotesk text-[0.95rem] group-hover:text-[#c63a2e] transition-colors">
                  contact@whiteowlz.com
                </div>
              </span>
            </a>
          </div>
        </div>
      </div>
      <div>
        <div className="font-mono-owlz font-bold text-[0.68rem] tracking-[0.3em] uppercase text-[#efe5d0]/60 mb-5">
          Shop
        </div>
        <ul className="space-y-3 font-grotesk">
          <li><Link className="kinetic-link" to="/shop/men">Men</Link></li>
          <li><Link className="kinetic-link" to="/shop/women">Women</Link></li>
          <li><Link className="kinetic-link" to="/shop/hoodies">Hoodies</Link></li>
          <li><Link className="kinetic-link" to="/shop/wallets">Wallets</Link></li>
        </ul>
      </div>
      <div>
        <div className="font-mono-owlz font-bold text-[0.68rem] tracking-[0.3em] uppercase text-[#efe5d0]/60 mb-5">
          House
        </div>
        <ul className="space-y-3 font-grotesk">
          <li><Link className="kinetic-link" to="/about">About</Link></li>
          <li><Link className="kinetic-link" to="/uniqueness">Our Uniqueness</Link></li>
          <li><Link className="kinetic-link" to="/testimonials">Testimonials</Link></li>
          <li><Link className="kinetic-link" to="/account">Account</Link></li>
          <li><Link className="kinetic-link" to="/wishlist">Wishlist</Link></li>
          <li><Link className="kinetic-link" to="/admin/login">Admin</Link></li>
          <li><a className="kinetic-link" href="mailto:contact@whiteowlz.com?subject=White%20Owlz%20%E2%80%94%20Support%20request" data-testid="footer-contact-link">Contact</a></li>
        </ul>
      </div>
    </div>
    <div className="border-t border-[#efe5d0]/10">
      <div className="max-w-[1600px] mx-auto px-6 md:px-10 py-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#efe5d0]/60">
        <span>© {new Date().getFullYear()} White Owlz. All eyes open.</span>
        <span>Crafted with warmth · Cream / Red / Ink</span>
      </div>
    </div>
  </footer>
);

export default Footer;
