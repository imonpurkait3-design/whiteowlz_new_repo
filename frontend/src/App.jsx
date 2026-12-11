import React, { Suspense } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import "@/App.css";

import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import SmoothScroll from "@/components/SmoothScroll";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";

const Home = React.lazy(() => import("@/pages/Home"));
const Shop = React.lazy(() => import("@/pages/Shop"));
const ProductDetail = React.lazy(() => import("@/pages/ProductDetail"));
const Checkout = React.lazy(() => import("@/pages/Checkout"));
const OrderSuccess = React.lazy(() => import("@/pages/OrderSuccess"));
const Login = React.lazy(() => import("@/pages/Login"));
const Signup = React.lazy(() => import("@/pages/Signup"));
const Account = React.lazy(() => import("@/pages/Account"));
const Wishlist = React.lazy(() => import("@/pages/Wishlist"));
const About = React.lazy(() => import("@/pages/About"));
const Uniqueness = React.lazy(() => import("@/pages/Uniqueness"));
const Testimonials = React.lazy(() => import("@/pages/Testimonials"));
const AuthCallback = React.lazy(() => import("@/pages/AuthCallback"));
const ForgotPassword = React.lazy(() => import("@/pages/ForgotPassword"));
const NotFound = React.lazy(() => import("@/pages/NotFound"));

const AdminLogin = React.lazy(() => import("@/pages/admin/AdminLogin"));
const AdminLayout = React.lazy(() => import("@/components/AdminLayout"));
const AdminDashboard = React.lazy(() => import("@/pages/admin/AdminDashboard"));
const AdminProducts = React.lazy(() => import("@/pages/admin/AdminProducts"));
const AdminOrders = React.lazy(() => import("@/pages/admin/AdminOrders"));
const AdminCoupons = React.lazy(() => import("@/pages/admin/AdminCoupons"));

const RouteLoading = () => (
  <div className="min-h-[40vh] flex items-center justify-center bg-[#efe5d0]">
    <div className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d]">
      Loading…
    </div>
  </div>
);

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
              <Suspense fallback={<RouteLoading />}>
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
              </Suspense>
            </AppShell>
          </SmoothScroll>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
