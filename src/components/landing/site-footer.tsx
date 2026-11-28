// Site footer, kept compact: the name set large and animated on the left (see FooterWordmark) with the
// one-line promise beneath it, the link columns on the right, then a slim row with the copyright and the
// team credit.

import { Heart } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { FooterWordmark } from "@/components/landing/footer-wordmark";
import { CONTAINER } from "@/components/landing/section-heading";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "#how" },
      { label: "Sources", href: "#sources" },
      { label: "Categories", href: "#categories" },
      { label: "FAQ", href: "#faq" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Create account", href: "/signup" },
      { label: "Log in", href: "/login" },
      { label: "Contact us", href: "#contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
];

const TEAM = [
  { name: "Arif Ali", photo: "/team/arif-ali.webp" },
  { name: "Umair Nawaz", photo: "/team/umair-nawaz.webp" },
  { name: "Arslan Tariq", photo: "/team/arslan-tariq.webp" },
];

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden border-t border-border bg-surface text-fg">
      <div className={cn(CONTAINER, "pt-10 lg:pt-12")}>
        <div className="grid gap-8 pb-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <Link href="/" aria-label={`${SITE.name} home`} className="mb-3 inline-flex items-center gap-2.5">
              <LogoMark className="size-7 rounded-[0.55rem]" />
            </Link>
            <FooterWordmark name={SITE.name} />
            <p className="mt-3 max-w-md text-pretty text-[14.5px] leading-relaxed text-fg-muted">
              Internships, hackathons, scholarships, research, courses, contests and events, ranked against your resume.
              Find it once. Never miss it again.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-6 md:col-span-5 md:justify-items-end lg:pl-10">
            {COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title} className="md:min-w-[9rem]">
                <p className="text-[13px] font-semibold">{col.title}</p>
                <ul className="mt-3 grid gap-2">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {l.href.startsWith("#") ? (
                        <a href={l.href} className="text-[14px] text-fg-muted transition-colors hover:text-fg">
                          {l.label}
                        </a>
                      ) : (
                        <Link href={l.href} className="text-[14px] text-fg-muted transition-colors hover:text-fg">
                          {l.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-fg-subtle">© {year} {SITE.name}. Free for students.</p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px]">
            <span className="flex items-center gap-1.5 text-fg-subtle">
              Built with <Heart size={13} weight="fill" className="text-accent" aria-label="love" /> by
            </span>
            <span className="flex -space-x-1.5" aria-hidden="true">
              {TEAM.map((m) => (
                <Image
                  key={m.name}
                  src={m.photo}
                  alt=""
                  width={24}
                  height={24}
                  className="size-6 rounded-full object-cover ring-2 ring-surface"
                />
              ))}
            </span>
            <span className="font-medium text-fg">
              {TEAM.slice(0, -1).map((m) => m.name).join(", ")} &amp; {TEAM[TEAM.length - 1].name}
            </span>
          </div>
        </div>
      </div>

    </footer>
  );
}
