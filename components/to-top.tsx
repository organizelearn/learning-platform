"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

/** Shows itself once the top is more than a screen and a half away. */
export function ToTop() {
  const [far, setFar] = useState(false);
  useEffect(() => {
    const look = () => setFar(window.scrollY > window.innerHeight * 1.5);
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, []);
  if (!far) return null;
  return (
    <button type="button" className="to-top" aria-label="Lên đầu trang" title="Lên đầu trang" onClick={() =>
      window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    }>
      <ArrowUp size={19} aria-hidden />
    </button>
  );
}
