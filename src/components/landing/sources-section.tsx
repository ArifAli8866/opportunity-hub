// Sources: a small grey heading over a centred, wrapping row of badges, each with the
// source's mark, a tiny "Pulling from" caption and its name. Monochrome logos are
// painted in the current text colour so they follow the theme.

import { Briefcase, BookOpenText, Code, Flask, GraduationCap } from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import { Reveal } from "@/components/landing/reveal";

type Source = { name: string; what: string; logo?: string; icon?: Icon; href: string };

// Every site the daily sync actually pulls from (src/lib/sources).
const SOURCES: Source[] = [
  { name: "Devpost", what: "Hackathons", logo: "/logos/devpost.svg", href: "https://devpost.com/hackathons" },
  { name: "Codeforces", what: "Contests", logo: "/logos/codeforces.svg", href: "https://codeforces.com/contests" },
  { name: "LeetCode", what: "Contests", logo: "/logos/leetcode.svg", href: "https://leetcode.com/contest" },
  { name: "CodeChef", what: "Contests", logo: "/logos/codechef.svg", href: "https://www.codechef.com/contests" },
  { name: "Coursera", what: "Courses", logo: "/logos/coursera.svg", href: "https://www.coursera.org" },
  { name: "Remotive", what: "Remote jobs", icon: Briefcase, href: "https://remotive.com" },
  { name: "Arbeitnow", what: "Internships", icon: Briefcase, href: "https://www.arbeitnow.com" },
  { name: "freeCodeCamp", what: "Courses", logo: "/logos/freecodecamp.svg", href: "https://www.freecodecamp.org" },
  { name: "Kaggle", what: "Competitions", logo: "/logos/kaggle.svg", href: "https://www.kaggle.com/competitions" },
  { name: "Google", what: "Programs", logo: "/logos/google.svg", href: "https://buildyourfuture.withgoogle.com" },
  { name: "Khan Academy", what: "Courses", logo: "/logos/khanacademy.svg", href: "https://www.khanacademy.org" },
  { name: "DAAD", what: "Scholarships", icon: GraduationCap, href: "https://www.daad.de/en/" },
  { name: "Harvard CS50", what: "Courses", icon: BookOpenText, href: "https://cs50.harvard.edu" },
  { name: "Mitacs", what: "Research", icon: Flask, href: "https://www.mitacs.ca/our-programs/globalink-research-internship-students/" },
  { name: "ICPC", what: "Contests", icon: Code, href: "https://icpc.global" },
];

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
  return (
    <section aria-labelledby="sources-title" className="px-4 py-20 md:py-28">
      <Reveal>
        <h2 id="sources-title" className="text-center text-xl font-semibold tracking-tight text-fg-subtle md:text-2xl">
          Pulling from {SOURCES.length} sources, every day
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
