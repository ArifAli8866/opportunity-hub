"use client";

// Infinite slider (after ibelick / motion-primitives) on the `motion` package this
// project already uses. Speed is in px/second so the pace stays constant however long
// the row is; hovering eases to `speedOnHover`. Size is tracked with a ResizeObserver,
// so no extra measuring dependency is needed. Reduced motion: the row stays still.

import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type InfiniteSliderProps = {
  children: React.ReactNode;
  gap?: number;
  /** Pixels per second. */
  speed?: number;
  /** Pixels per second while hovered. */
  speedOnHover?: number;
  reverse?: boolean;
  className?: string;
};

export function InfiniteSlider({ children, gap = 16, speed = 60, speedOnHover, reverse = false, className }: InfiniteSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [currentSpeed, setCurrentSpeed] = useState(speed);
  const [settling, setSettling] = useState(false);
  const [cycle, setCycle] = useState(0);
  const x = useMotionValue(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !width) return;
    const half = (width + gap) / 2; // the children are rendered twice
    const from = reverse ? -half : 0;
    const to = reverse ? 0 : -half;
    const controls = settling
      ? animate(x, [x.get(), to], {
          ease: "linear",
          duration: Math.abs(to - x.get()) / currentSpeed,
          onComplete: () => {
            setSettling(false);
            setCycle((c) => c + 1);
          },
        })
      : animate(x, [from, to], {
          ease: "linear",
          duration: half / currentSpeed,
          repeat: Infinity,
          repeatType: "loop",
          onRepeat: () => x.set(from),
        });
    return () => controls.stop();
  }, [cycle, x, currentSpeed, width, gap, settling, reverse, reduced]);

  const hover = speedOnHover
    ? {
        onHoverStart: () => {
          setSettling(true);
          setCurrentSpeed(speedOnHover);
        },
        onHoverEnd: () => {
          setSettling(true);
          setCurrentSpeed(speed);
        },
      }
    : {};

  return (
    <div className={cn("overflow-hidden", className)}>
      <motion.div ref={trackRef} className="flex w-max" style={{ x, gap: `${gap}px` }} {...hover}>
        {children}
        {children}
      </motion.div>
    </div>
  );
}
