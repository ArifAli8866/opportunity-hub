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
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;

    const start = () => {
      if (mq.matches || lenis) return;
      lenis = new Lenis({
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
    };

    const stop = () => {
      if (!lenis) return;
      lenis.destroy();
      lenis = null;
      delete window.__lenis;
    };

    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) stop();
      else start();
    };

    start();
    mq.addEventListener("change", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
      stop();
    };
  }, []);
  return null;
}
