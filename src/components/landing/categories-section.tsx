// Categories:
// - Tablet (sm/md): 2 x 4 grid of all 8 categories.
// - Desktop & LED (lg+): 4 x 2 grid (2 rows for all 8 categories).
// - Mobile (< sm): 4 compact paired cards (Jobs & Internships, Hackathons & Coding Contests,
//   Scholarships & Research, Courses & Events) so mobile stays short and scannable.

import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { CategoryArt } from "@/components/category-art";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";
import { CATEGORY_META } from "@/lib/categories";
import type { Category } from "@/lib/types";

const ITEMS: { cat: Category; text: string }[] = [
  {
    cat: "internships",
    text: "Paid and unpaid remote & on-site internships, keeping senior roles out of students’ way.",
  },
  {
    cat: "hackathons",
    text: "Online and in-person hackathons from Devpost, MLH, Unstop and university GDG chapters.",
  },
  {
    cat: "scholarships",
    text: "Fully and partially funded scholarships like DAAD, Fulbright and Chevening with clear deadlines.",
  },
  {
    cat: "research",
    text: "Summer research programs, fellowships and lab roles such as Mitacs Globalink for your field.",
  },
  {
    cat: "courses",
    text: "Free courses from Microsoft Learn, CS50, freeCodeCamp, PIAIC and NAVTTC matched to your gaps.",
  },
  {
    cat: "competitions",
    text: "Upcoming Codeforces rounds, ICPC Asia Topi, Kaggle and picoCTF challenges in one place.",
  },
  {
    cat: "jobs",
    text: "Full-time, part-time and contract roles for graduates and professionals ranked by skill fit.",
  },
  {
    cat: "events",
    text: "DevFests, Build with AI days, workshops and tech meetups across Pakistani campuses and online.",
  },
];

const MOBILE_GROUPS: {
  title: string;
  cats: [Category, Category];
  text: string;
}[] = [
  {
    title: "Jobs & Internships",
    cats: ["jobs", "internships"],
    text: "Full-time, contract, and student internships—remote and on-site, matched to your level.",
  },
  {
    title: "Hackathons & Coding Contests",
    cats: ["hackathons", "competitions"],
    text: "Devpost, MLH, Unstop, Codeforces, ICPC, Kaggle and campus build events.",
  },
  {
    title: "Scholarships & Research",
    cats: ["scholarships", "research"],
    text: "Funded degrees (DAAD, Fulbright, Chevening) and summer research fellowships like Mitacs.",
  },
  {
    title: "Courses & Events",
    cats: ["courses", "events"],
    text: "Free skill-gap courses plus DevFests, Build with AI days, workshops and campus meetups.",
  },
];

export function CategoriesSection({ counts }: { counts: Record<Category, number> | null }) {
  return (
    <section
      id="categories"
      aria-labelledby="categories-title"
      className="scroll-mt-20 px-4 pb-6 pt-4 sm:px-6 md:pb-8 md:pt-6 lg:px-10 xl:px-14"
    >
      <SectionHeading
        id="categories-title"
        eyebrow="Categories"
        title="Built for every next step"
        subtitle={
          <>
            From your first internship to a funded master’s, a weekend hackathon or a new skill, Wayfind keeps every kind
            of opportunity in one feed, ranked for you.
          </>
        }
      />

      {/* Mobile (< sm): 4 compact paired cards to keep phone scrolling short and clean */}
      <div className="mx-auto mt-6 grid w-full grid-cols-1 gap-3 sm:hidden">
        {MOBILE_GROUPS.map((g, i) => {
          const [c1, c2] = g.cats;
          const groupTotal = counts ? (counts[c1] ?? 0) + (counts[c2] ?? 0) : null;
          return (
            <Reveal key={g.title} delay={i * 0.04}>
              <div className="relative isolate overflow-hidden rounded-[1.25rem] bg-bg-subtle p-4 ring-1 ring-border/60">
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-12 -top-12 -z-20 size-36 rounded-full bg-accent/10 blur-2xl"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute right-1.5 top-2 -z-10 w-[96px] text-accent opacity-30 [mask-image:linear-gradient(to_bottom,#000_50%,transparent_90%)] dark:opacity-40"
                >
                  <CategoryArt category={c1} />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex -space-x-1.5">
                    <span className="grid size-9 place-items-center rounded-full bg-surface text-fg shadow-[0_1px_2px_oklch(0.2_0.01_260/0.06)] ring-2 ring-bg-subtle">
                      <CategoryIcon category={c1} className="size-4" />
                    </span>
                    <span className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent-ink shadow-[0_1px_2px_oklch(0.2_0.01_260/0.06)] ring-2 ring-bg-subtle">
                      <CategoryIcon category={c2} className="size-4" />
                    </span>
                  </div>
                  {groupTotal !== null && (
                    <span className="rounded-full bg-surface px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-fg-subtle ring-1 ring-border/60">
                      {groupTotal.toLocaleString()} open
                    </span>
                  )}
                </div>

                <h3 className="mt-3 text-[17px] font-semibold leading-snug tracking-tight">{g.title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">{g.text}</p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {g.cats.map((c) => (
                    <Link
                      key={c}
                      href={`/dashboard/${c}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-surface px-3 text-xs font-medium text-fg ring-1 ring-border/70 transition-colors active:scale-[0.98]"
                    >
                      <span>{CATEGORY_META[c].label}</span>
                      {counts && (
                        <span className="font-mono text-[10.5px] tabular-nums text-fg-subtle">
                          {counts[c].toLocaleString()}
                        </span>
                      )}
                      <ArrowRight size={11} className="text-fg-subtle" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>

      {/* Tablet & Desktop (sm+): 8 categories in 2 crisp rows on lg+ (4 x 2), 2 x 4 on sm/md */}
      <div className="mx-auto mt-7 hidden w-full max-w-[1680px] gap-3.5 sm:grid sm:grid-cols-2 md:mt-8 lg:grid-cols-4 lg:gap-4">
        {ITEMS.map(({ cat, text }, i) => (
          <Reveal key={cat} delay={(i % 4) * 0.05}>
            <Link
              href={`/dashboard/${cat}`}
              className="group relative isolate flex h-full flex-col overflow-hidden rounded-[1.4rem] bg-bg-subtle p-5 ring-1 ring-border/60 transition-[background-color,transform,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:bg-surface-2 hover:ring-accent/35 xl:p-6"
            >
              {/* Soft mint-teal corner wash */}
              <div
                aria-hidden
                className="pointer-events-none absolute -right-16 -top-16 -z-20 size-52 rounded-full bg-accent/10 blur-3xl transition-[background-color] duration-500 group-hover:bg-accent/20"
              />
              {/* Scaled themed illustration */}
              <div
                aria-hidden
                className="pointer-events-none absolute right-1.5 top-2 -z-10 w-[112px] text-accent opacity-35 transition-[opacity,transform] duration-500 ease-out-expo [mask-image:linear-gradient(to_bottom,#000_50%,transparent_90%)] group-hover:opacity-80 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:scale-[1.03] dark:opacity-45 dark:group-hover:opacity-85 xl:w-[134px]"
              >
                <CategoryArt category={cat} />
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-fg shadow-[0_1px_2px_oklch(0.2_0.01_260/0.06)] transition-colors duration-300 group-hover:bg-accent-soft group-hover:text-accent-ink xl:size-12">
                  <CategoryIcon category={cat} className="size-[18px] xl:size-[19px]" />
                </span>
                {counts && (
                  <span className="rounded-full bg-surface px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-fg-subtle ring-1 ring-border/60">
                    {counts[cat].toLocaleString()} open
                  </span>
                )}
              </div>

              <h3 className="mt-4 text-[19px] font-semibold leading-snug tracking-tight xl:text-[21px]">
                {CATEGORY_META[cat].label}
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg-muted xl:text-[14px]">{text}</p>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
