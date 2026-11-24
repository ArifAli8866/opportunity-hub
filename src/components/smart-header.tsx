"use client";

import { useHeaderVisible } from "@/lib/use-scroll-direction";
import { cn } from "@/lib/utils";

/**
 * Reusable flush sticky header that hides smoothly on downward scroll
 * and reveals on upward scroll (headroom pattern).
 */
export function SmartHeader({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const visible = useHeaderVisible();

  return (
    <header
      data-header-visible={visible ? "true" : "false"}
      className={cn(
        "sticky top-0 z-20 transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none has-[:focus-visible]:translate-y-0",
        !visible && "-translate-y-full",
        className,
      )}
    >
      {children}
    </header>
  );
}
