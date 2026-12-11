import React from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import "@/App.css";

import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import SmoothScroll from "@/components/SmoothScroll";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";

import Home from "@/pages/Home";
import Shop from "@/pages/Shop";
import ProductDetail from "@/pages/ProductDetail";
import Checkout from "@/pages/Checkout";
import OrderSuccess from "@/pages/OrderSuccess";
import Login from "@/pages/Login";
import Signup from "@/pages/Signup";
import Account from "@/pages/Account";
import Wishlist from "@/pages/Wishlist";
import About from "@/pages/About";
import Uniqueness from "@/pages/Uniqueness";
import Testimonials from "@/pages/Testimonials";
import AuthCallback from "@/pages/AuthCallback";
import ForgotPassword from "@/pages/ForgotPassword";
import NotFound from "@/pages/NotFound";

import AdminLogin from "@/pages/admin/AdminLogin";
import AdminLayout from "@/components/AdminLayout";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminProducts from "@/pages/admin/AdminProducts";
import AdminOrders from "@/pages/admin/AdminOrders";
import AdminCoupons from "@/pages/admin/AdminCoupons";

const AppShell = ({ children }) => {
  const loc = useLocation();
  // Emergent Google Auth callback: intercept synchronously so it lands FIRST
  // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
  if (loc.hash && loc.hash.includes("session_id=")) {
    return (
      <div className="min-h-screen bg-[#efe5d0] text-[#1a1918] grain">
        <AuthCallback />
      </div>
    );
  }
  const isAdmin = loc.pathname.startsWith("/admin");
  const isAuthPage =
    loc.pathname === "/login" ||
    loc.pathname === "/signup" ||
    loc.pathname === "/forgot-password" ||
    loc.pathname === "/admin/login";

  return (
    <div className="min-h-screen bg-[#efe5d0] text-[#1a1918] grain">
      {!isAdmin && !isAuthPage && <Header />}
      {children}
      {!isAdmin && !isAuthPage && <Footer />}
      {!isAdmin && <CartDrawer />}
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "#1a1918",
            color: "#efe5d0",
            border: "1px solid #efe5d0",
            fontFamily: "Bricolage Grotesque, sans-serif",
            letterSpacing: "0.04em",
          },
        }}
      />
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <SmoothScroll>
            <AppShell>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/shop/:section" element={<Shop />} />
                <Route path="/product/:id" element={<ProductDetail />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/order/success" element={<OrderSuccess />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/account" element={<Account />} />
                <Route path="/wishlist" element={<Wishlist />} />
                <Route path="/about" element={<About />} />
                <Route path="/uniqueness" element={<Uniqueness />} />
                <Route path="/testimonials" element={<Testimonials />} />
                <Route path="*" element={<NotFound />} />

                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="products" element={<AdminProducts />} />
                  <Route path="orders" element={<AdminOrders />} />
                  <Route path="coupons" element={<AdminCoupons />} />
                </Route>
              </Routes>
            </AppShell>
          </SmoothScroll>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
