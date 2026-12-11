import React from "react";
import { Link } from "react-router-dom";

const NotFound = () => (
  <main className="pt-40 pb-32 min-h-[70vh] text-center px-6">
    <p className="font-mono-owlz text-[0.68rem] uppercase tracking-[0.3em] text-[#5c564d] mb-4">
      — 404
    </p>
    <h1 className="font-serif-display text-6xl md:text-8xl leading-[0.9] mb-6">
      This nest <span className="italic text-[#c63a2e]">is empty.</span>
    </h1>
    <p className="font-grotesk text-[#5c564d] mb-10">
      The page you requested does not exist.
    </p>
    <Link to="/" className="btn-primary">Back home</Link>
  </main>
);

export default NotFound;
