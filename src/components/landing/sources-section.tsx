// Sources: a small grey heading over a centred, wrapping row of badges, each with the
// source's mark, a tiny "Pulling from" caption and its name. Monochrome logos are
// painted in the current text colour so they follow the theme.

import { BookOpenText, Briefcase, CalendarDots, Code, Flask, GraduationCap, Lightning } from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import { Reveal } from "@/components/landing/reveal";

/** live = fetched automatically on a schedule; otherwise a hand-checked official programme page. */
type Source = { name: string; what: string; logo?: string; icon?: Icon; href: string; live?: boolean };

// Every site the daily sync actually pulls from (src/lib/sources), plus the official pages
// behind the hand-checked curated list. Sites whose terms forbid scraping are never listed
// here as sources; LeetCode/CodeChef/AtCoder appear only via the official CLIST API.
const BASE_SOURCES: Source[] = [
  { name: "Devpost", what: "Hackathons", logo: "/logos/devpost.svg", href: "https://devpost.com/hackathons", live: true },
  { name: "MLH", what: "University hackathons", icon: Lightning, href: "https://www.mlh.com", live: true },
  { name: "Google Developer Groups", what: "Pakistan events", logo: "/logos/google.svg", href: "https://gdg.community.dev", live: true },
  { name: "Unstop", what: "Open hackathons", icon: Lightning, href: "https://unstop.com/hackathons", live: true },
  { name: "Codeforces", what: "Contests", logo: "/logos/codeforces.svg", href: "https://codeforces.com/contests", live: true },
  { name: "Microsoft Learn", what: "Free courses", icon: BookOpenText, href: "https://learn.microsoft.com/training/", live: true },
  { name: "Remotive", what: "Remote jobs", icon: Briefcase, href: "https://remotive.com", live: true },
  { name: "Arbeitnow", what: "Internships", icon: Briefcase, href: "https://www.arbeitnow.com", live: true },
  { name: "HEC Pakistan", what: "Scholarships", icon: GraduationCap, href: "https://www.hec.gov.pk/english/scholarshipsgrants/" },
  { name: "freeCodeCamp", what: "Courses", logo: "/logos/freecodecamp.svg", href: "https://www.freecodecamp.org" },
  { name: "Harvard CS50", what: "Courses", icon: BookOpenText, href: "https://cs50.harvard.edu" },
  { name: "Mitacs", what: "Research", icon: Flask, href: "https://www.mitacs.ca/our-programs/globalink-research-internship-students/" },
  { name: "ICPC", what: "Contests", icon: Code, href: "https://icpc.global" },
  { name: "SOFTEC", what: "University events", icon: CalendarDots, href: "https://softecnu.org/" },
];

/** API-key sources only count once their keys are configured on the server. */
function activeSources(): Source[] {
  const out = [...BASE_SOURCES];
  if (process.env.CLIST_USERNAME && process.env.CLIST_API_KEY) {
    out.splice(5, 0, { name: "LeetCode · CodeChef · AtCoder", what: "Contests via CLIST", icon: Code, href: "https://clist.by", live: true });
  }
  if (process.env.KAGGLE_API_TOKEN || (process.env.KAGGLE_USERNAME && process.env.KAGGLE_KEY)) {
    out.splice(5, 0, { name: "Kaggle", what: "Competitions", logo: "/logos/kaggle.svg", href: "https://www.kaggle.com/competitions", live: true });
  }
  return out;
}

function Mark({ s }: { s: Source }) {
  if (s.logo) {
    return (
      <span
        aria-hidden="true"
        className="size-6 bg-current"
        style={{
          maskImage: `url(${s.logo})`,
          WebkitMaskImage: `url(${s.logo})`,
          maskSize: "contain",
          WebkitMaskSize: "contain",
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
          maskPosition: "center",
        }}
      />
    );
  }
  const I = s.icon ?? Briefcase;
  return <I aria-hidden="true" size={24} weight="duotone" />;
}

export function SourcesSection() {
  const SOURCES = activeSources();
  return (
    <section aria-labelledby="sources-title" className="px-4 py-20 md:py-28">
      <Reveal>
        <h2 id="sources-title" className="text-center text-xl font-semibold tracking-tight text-fg-subtle md:text-2xl">
          Live from {SOURCES.filter((s) => s.live).length} sources, plus {SOURCES.filter((s) => !s.live).length} hand-checked
          official programmes
        </h2>
      </Reveal>

      <ul className="mx-auto mt-10 grid max-w-5xl grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:justify-center sm:gap-3 md:mt-12 md:gap-4">
        {SOURCES.map((s, i) => (
          <li key={s.name}>
            <Reveal delay={(i % 8) * 0.04}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-[52px] items-center gap-2.5 rounded-xl border border-border bg-surface pl-3 pr-3 sm:gap-3 sm:pl-3.5 sm:pr-5 text-fg-muted shadow-[0_1px_2px_oklch(0.2_0.01_260/0.04)] transition-[border-color,transform,color] duration-300 hover:-translate-y-0.5 hover:border-border-strong hover:text-fg"
              >
                <span className="grid size-8 shrink-0 place-items-center text-fg transition-colors duration-300 group-hover:text-accent">
                  <Mark s={s} />
                </span>
                <span className="min-w-0 leading-none">
                  <span className="block truncate text-[9px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
                    <span className="hidden sm:inline">Pulling from · </span>
                    {s.what}
                  </span>
                  <span className="mt-1 block truncate text-[14px] font-semibold tracking-tight text-fg sm:text-[15px]">{s.name}</span>
                </span>
              </a>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
