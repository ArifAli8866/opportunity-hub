// Site footer: clean full-width dark slab with a luminous top hairline,
// brand summary + inline links, team credits, and a compact interactive halftone "wayfind" wordmark.

import { Heart } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import HalftoneWordmarkFooter from "@/components/ui/halftone-wordmark-footer";
import { SITE } from "@/lib/site";

const FOOTER_BG = "oklch(0.155 0.018 248)";
const FOOTER_DOT = "oklch(0.26 0.022 248)";

const FOOTER_LINKS: { label: string; href: string }[] = [
  { label: "Home", href: "/" },
  { label: "How it works", href: "#how" },
  { label: "Categories", href: "#categories" },
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "#contact" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Log in", href: "/login" },
  { label: "Register", href: "/signup" },
];

const TEAM = [
  { name: "Arif Ali", photo: "/team/arif-ali.webp" },
  { name: "Umair Nawaz", photo: "/team/umair-nawaz.webp" },
  { name: "Arslan Tariq", photo: "/team/arslan-tariq.webp" },
];

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer
      className="relative overflow-hidden border-t border-white/[0.08] text-[oklch(0.96_0.003_260)]"
      style={{ background: FOOTER_BG }}
    >
      {/* Clean full-width top accent shimmer */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[oklch(0.76_0.11_180/0.6)] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-20 w-[min(920px,80%)] bg-[radial-gradient(ellipse_at_top,oklch(0.68_0.11_188/0.14),transparent_72%)]"
      />

      <div className="relative mx-auto w-full max-w-[1680px] px-4 pt-8 sm:px-6 md:pt-10 lg:px-10 xl:px-14">
        {/* Top row: brand + compact navigation links */}
        <div className="flex flex-col gap-4 pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href="/" className="inline-flex items-center gap-2">
              <LogoMark className="size-7 rounded-[0.55rem] ring-1 ring-white/15" />
              <span className="text-[15px] font-semibold tracking-tight">{SITE.name}</span>
            </Link>
            <span aria-hidden="true" className="hidden text-white/25 sm:inline">·</span>
            <p className="text-sm text-white/65">
              Find it once. <span className="font-serif italic text-white/85">Never miss it again.</span>
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {FOOTER_LINKS.map((l) =>
              l.href.startsWith("#") ? (
                <a
                  key={l.label}
                  href={l.href}
                  className="text-[13.5px] text-white/70 transition-colors hover:text-white"
                >
                  {l.label}
                </a>
              ) : (
                <Link
                  key={l.label}
                  href={l.href}
                  className="text-[13.5px] text-white/70 transition-colors hover:text-white"
                >
                  {l.label}
                </Link>
              ),
            )}
          </nav>
        </div>

        {/* Hairline + credits & copyright */}
        <div className="flex flex-col gap-2.5 border-t border-white/[0.08] py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-white/45">© {year} {SITE.name}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs font-medium">
            <span className="flex items-center gap-1.5 text-white/75">
              Built with <Heart size={12} weight="fill" className="text-accent" aria-label="love" /> by
            </span>
            <span className="flex -space-x-1" aria-hidden="true">
              {TEAM.map((m) => (
                <Image
                  key={m.name}
                  src={m.photo}
                  alt=""
                  width={22}
                  height={22}
                  className="size-[22px] rounded-full object-cover ring-2"
                  style={{ ["--tw-ring-color" as string]: FOOTER_BG }}
                />
              ))}
            </span>
            <span className="text-white/90">
              {TEAM.slice(0, -1).map((m) => m.name).join(", ")} &amp; {TEAM[TEAM.length - 1].name}
            </span>
          </div>
        </div>
      </div>

      {/* Compact interactive halftone wordmark (same dot physics, warmth & click wave, scaled smaller) */}
      <div className="mx-auto w-full max-w-[820px] px-4 sm:px-6">
        <HalftoneWordmarkFooter
          bare
          wordmark={SITE.name.toLowerCase()}
          palette={{ background: FOOTER_BG, ink: FOOTER_DOT, dot: FOOTER_DOT, warm: "var(--accent)" }}
          fontFamily="var(--font-geist-sans)"
          dotGap={5}
          height="clamp(58px, 14vw, 120px)"
          crop={0.18}
          grain={0.3}
        />
      </div>
    </footer>
  );
}
