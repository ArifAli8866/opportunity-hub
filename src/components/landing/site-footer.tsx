// Site footer: a dark slab with a page-coloured tab cut into its top edge, a brand
// block, three link columns, credits, and the giant halftone "wayfind" printed faintly
// along the bottom (same pointer/click animation as before, just dimmed).

import { ArrowRight, Heart } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import HalftoneWordmarkFooter from "@/components/ui/halftone-wordmark-footer";
import { SITE } from "@/lib/site";

const FOOTER_BG = "oklch(0.15 0.006 260)";
const FOOTER_DOT = "oklch(0.22 0.008 260)";

type FooterLink = { label: string; href: string; external?: boolean };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Menu",
    links: [
      { label: "Home", href: "/" },
      { label: "How it works", href: "#how" },
      { label: "Categories", href: "#categories" },
      { label: "Pricing", href: "#pricing" },
      { label: "FAQ", href: "#faq" },
      { label: "Contact", href: "#contact" },
    ],
  },
  {
    title: "Explore",
    links: [
      { label: "Internships", href: "/dashboard/internships" },
      { label: "Hackathons", href: "/dashboard/hackathons" },
      { label: "Scholarships", href: "/dashboard/scholarships" },
      { label: "Research", href: "/dashboard/research" },
      { label: "Coding contests", href: "/dashboard/competitions" },
      { label: "Events", href: "/dashboard/events" },
    ],
  },
  {
    title: "Sources",
    links: [
      { label: "Devpost", href: "https://devpost.com/hackathons", external: true },
      { label: "Codeforces", href: "https://codeforces.com/contests", external: true },
      { label: "MLH", href: "https://www.mlh.com", external: true },
      { label: "Google Developer Groups", href: "https://gdg.community.dev", external: true },
      { label: "Microsoft Learn", href: "https://learn.microsoft.com/training/", external: true },
      { label: "Remotive", href: "https://remotive.com", external: true },
    ],
  },
];

const TEAM = [
  { name: "Arif Ali", photo: "/team/arif-ali.webp" },
  { name: "Umair Nawaz", photo: "/team/umair-nawaz.webp" },
  { name: "Arslan Tariq", photo: "/team/arslan-tariq.webp" },
];

/** Fills the corner where the page-coloured tab meets the dark slab, so the slab reads as rounded. */
function Fillet({ side }: { side: "left" | "right" }) {
  return (
    <span
      aria-hidden="true"
      className="absolute top-0 size-8"
      style={{
        [side === "left" ? "right" : "left"]: "100%",
        background: `radial-gradient(circle at ${side === "left" ? "0" : "100%"} 100%, transparent 31.5px, var(--bg) 32px)`,
      }}
    />
  );
}

export function SiteFooter({ signedIn = false }: { signedIn?: boolean }) {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden text-[oklch(0.96_0.003_260)]" style={{ background: FOOTER_BG }}>
      {/* Page-coloured tab hanging into the slab */}
      <div className="relative mx-4 h-8 rounded-b-[2rem] bg-bg md:mx-auto md:h-10 md:max-w-6xl">
        <Fillet side="left" />
        <Fillet side="right" />
      </div>

      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-12 px-6 pb-6 pt-16 md:grid-cols-3 md:px-8 md:pt-20 lg:grid-cols-[1.35fr_1fr_1fr_1fr] lg:gap-8 lg:px-4">
        {/* Brand block */}
        <div className="col-span-2 max-w-sm md:col-span-3 md:max-w-md lg:col-span-1 lg:max-w-sm">
          <Link href="/" className="flex items-center gap-2.5">
            <LogoMark className="size-8 rounded-[0.6rem] ring-1 ring-white/15" />
            <span className="font-semibold">{SITE.name}</span>
            <span className="text-white/45">for students</span>
          </Link>
          <p className="mt-6 text-[28px] font-semibold leading-none tracking-tight">
            Find it once.
            <br />
            <span className="font-serif text-[30px] font-normal italic tracking-tight">Never miss it again.</span>
          </p>
          <p className="mt-5 text-sm leading-relaxed text-white/60">
            Internships, research, hackathons, scholarships, courses and coding contests from across the web, ranked
            against your resume so the right ones reach you first.
          </p>
          <Link
            href={signedIn ? "/dashboard" : "/signup"}
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[oklch(0.18_0.01_260)] transition-transform active:scale-[0.98]"
          >
            {signedIn ? "Open your dashboard" : "Get started free"}
            <ArrowRight size={14} weight="bold" />
          </Link>
          <p className="mt-6 text-xs text-white/45">© {year} {SITE.name}. All rights reserved.</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2 text-xs font-medium">
            <span className="flex items-center gap-1.5">
              Built with <Heart size={13} weight="fill" className="text-accent" aria-label="love" /> by
            </span>
            <span className="flex -space-x-1" aria-hidden="true">
              {TEAM.map((m) => (
                <Image
                  key={m.name}
                  src={m.photo}
                  alt=""
                  width={28}
                  height={28}
                  className="size-7 rounded-full object-cover ring-2"
                  // ring colour matches the slab so the stack looks cut out
                  style={{ ["--tw-ring-color" as string]: FOOTER_BG }}
                />
              ))}
            </span>
            <span>
              {TEAM.slice(0, -1).map((m) => m.name).join(", ")} &amp; {TEAM[TEAM.length - 1].name}
            </span>
          </div>
        </div>

        {/* Link columns */}
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="text-sm font-medium text-white/45">{col.title}</h3>
            <ul className="mt-5 grid gap-3.5">
              {col.links.map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="text-[15px] text-white/85 transition-colors hover:text-white"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      {/* Faint halftone wordmark */}
      <div className="mx-auto mt-6 max-w-6xl px-4 md:mt-10">
        <HalftoneWordmarkFooter
          bare
          wordmark={SITE.name.toLowerCase()}
          palette={{ background: FOOTER_BG, ink: FOOTER_DOT, dot: FOOTER_DOT, warm: "var(--accent)" }}
          fontFamily="var(--font-geist-sans)"
          height="clamp(110px, 21vw, 270px)"
          crop={0.22}
          grain={0.3}
        />
      </div>
    </footer>
  );
}
