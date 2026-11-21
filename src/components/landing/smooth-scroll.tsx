"use client";

// Gliding scroll for the landing page (Lenis). Anchor links (#how, #pricing, ...) ease
// into place below the fixed nav. Off when the visitor prefers reduced motion. The
// instance is exposed on window so in-page controls (e.g. the How it works step tabs)
// can scroll through it instead of fighting it.

import "lenis/dist/lenis.css";
import Lenis from "lenis";
import { useEffect } from "react";

declare global {
  interface Window {
    __lenis?: Lenis;
  }
}

export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.075, // lower = longer, silkier glide (Lenis default is 0.1)
      smoothWheel: true,
      wheelMultiplier: 0.9,
      // Touchpads and phones glide too, instead of falling back to native scrolling.
      syncTouch: true,
      syncTouchLerp: 0.075,
      touchInertiaExponent: 1.7,
      touchMultiplier: 1,
      anchors: true, // sections already carry scroll-margin-top for the fixed nav
    });
    window.__lenis = lenis;
    return () => {
      lenis.destroy();
      delete window.__lenis;
    };
  }, []);
  return null;
}
