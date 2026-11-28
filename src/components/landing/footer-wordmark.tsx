"use client";

// The footer's name plate: "Wayfind" set large in the serif italic, each letter rising into place one
// after another when it scrolls into view, then lifting on hover. A soft charcoal-to-green gradient runs
// through the letters. Under reduced motion it just sits there.

import { motion } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion-safe";

export function FooterWordmark({ name }: { name: string }) {
  const reduced = useReducedMotionSafe();
  return (
    <p
      aria-label={name}
      className="flex select-none overflow-hidden pb-2 pl-1 pr-3 font-serif text-[clamp(3.75rem,8vw,7rem)] italic leading-[0.95] tracking-[-0.03em]"
    >
      {name.split("").map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          initial={reduced ? false : { y: "105%", opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={{ once: true, margin: "0px 0px -10% 0px" }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: i * 0.06 }}
          whileHover={reduced ? undefined : { y: -8, transition: { type: "spring", stiffness: 400, damping: 18 } }}
          className="inline-block bg-gradient-to-br from-fg from-35% to-brand bg-clip-text pr-[0.02em] text-transparent"
         
        >
          {ch}
        </motion.span>
      ))}
    </p>
  );
}
