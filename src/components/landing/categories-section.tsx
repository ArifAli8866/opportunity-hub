// Categories: centred heading over a three-column grid of soft rounded cards, each
// with an icon in a white circle, a tight bold title and a short description.
// Eight categories plus one card pointing to the mixed "For you" feed (a 3 x 3 grid on desktop).

import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { CategoryArt } from "@/components/landing/category-art";
import { Reveal } from "@/components/landing/reveal";
import { CATEGORY_META } from "@/lib/categories";
import type { Category } from "@/lib/types";

const ITEMS: { cat: Category; text: string }[] = [
  {
    cat: "internships",
    text: "Paid and unpaid internships, remote and on-site, from Remotive and Arbeitnow. Students see these first, with senior roles kept out of the way.",
  },
  {
    cat: "hackathons",
    text: "Online and in-person hackathons from Devpost, MLH, Unstop and GDG chapters at Pakistani universities. Events near your city score higher.",
  },
  {
    cat: "scholarships",
    text: "Fully and partially funded scholarships such as DAAD, Fulbright and Chevening, with deadlines so you apply in time.",
  },
  {
    cat: "research",
    text: "Summer research programs, fellowships and research roles such as Mitacs Globalink, picked for your field.",
  },
  {
    cat: "courses",
    text: "Free courses from Microsoft Learn, freeCodeCamp, Harvard CS50 and Pakistani programmes like PIAIC and NAVTTC, matched to the skills you're missing.",
  },
  {
    cat: "competitions",
    text: "Upcoming Codeforces rounds, ICPC including the Asia Topi regional at GIKI, plus Kaggle and picoCTF, all in one list.",
  },
  {
    cat: "jobs",
    text: "Full-time, part-time and contract roles for graduates and professionals, ranked by how well your skills fit.",
  },
  {
    cat: "events",
    text: "DevFests, Build with AI days, workshops and meetups from Google Developer Groups at NUST, GIKI, NED, FAST, COMSATS and more.",
  },
];

export function CategoriesSection({
  counts,
  total,
  signedIn,
}: {
  counts: Record<Category, number> | null;
  total: number | null;
  signedIn: boolean;
}) {
  return (
    <section id="categories" aria-labelledby="categories-title" className="scroll-mt-20 px-4 py-24 md:py-32">
      <Reveal className="mx-auto max-w-2xl text-center">
        <h2 id="categories-title" className="text-4xl font-semibold leading-[1.02] tracking-tighter md:text-6xl">
          Built for every next step
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-fg-muted">
          From your first internship to a funded master’s, a weekend hackathon or a new skill, Wayfind keeps every kind
          of opportunity in one feed, ranked for you.
        </p>
      </Reveal>

      <div className="mx-auto mt-14 grid max-w-6xl gap-4 sm:grid-cols-2 md:mt-16 lg:grid-cols-3 lg:gap-5">
        {ITEMS.map(({ cat, text }, i) => (
          <Reveal key={cat} delay={(i % 3) * 0.06}>
            <Link
              href={`/dashboard/${cat}`}
              className="group relative isolate flex h-full flex-col overflow-hidden rounded-[2rem] bg-bg-subtle p-8 transition-[background-color,transform] duration-300 ease-out hover:-translate-y-1 hover:bg-surface-2 md:p-10"
            >
              {/* Soft mint wash in the corner so the card isn't flat grey; warms up on hover. */}
              <div
                aria-hidden
                className="pointer-events-none absolute -right-20 -top-20 -z-20 size-72 rounded-full bg-accent/10 blur-3xl transition-[background-color] duration-500 group-hover:bg-accent/20 dark:bg-accent/10 dark:group-hover:bg-accent/20"
              />
              {/* Themed illustration in brand green: translucent fills + line work, fading out before the text. */}
              <div
                aria-hidden
                className="pointer-events-none absolute right-2 top-3 -z-10 w-[196px] text-accent opacity-45 transition-[opacity,transform] duration-500 ease-out-expo [mask-image:linear-gradient(to_bottom,#000_55%,transparent_92%)] group-hover:opacity-90 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:scale-[1.03] dark:opacity-55 dark:group-hover:opacity-90 md:w-[220px]"
              >
                <CategoryArt category={cat} />
              </div>
              <div className="flex items-start justify-between">
                <span className="grid size-16 place-items-center rounded-full bg-surface text-fg shadow-[0_1px_2px_oklch(0.2_0.01_260/0.06)] transition-colors duration-300 group-hover:bg-accent-soft group-hover:text-accent-ink">
                  <CategoryIcon category={cat} className="size-[22px]" />
                </span>
                {counts && (
                  <span className="rounded-full bg-surface px-2.5 py-1 font-mono text-[11px] tabular-nums text-fg-subtle">
                    {counts[cat].toLocaleString()} open
                  </span>
                )}
              </div>
              <h3 className="mt-6 text-[28px] font-semibold leading-[1.05] tracking-tighter">{CATEGORY_META[cat].label}</h3>
              <p className="mt-4 text-[15px] leading-relaxed text-fg-muted">{text}</p>
            </Link>
          </Reveal>
        ))}

        {/* "For you" card: full width on tablets, the ninth cell of the 3 x 3 grid on desktop */}
        <Reveal delay={0.12} className="sm:col-span-2 lg:col-span-1">
          <div className="flex h-full flex-col justify-between gap-8 rounded-[2rem] bg-accent-soft p-8 md:flex-row md:items-end md:p-10 lg:flex-col lg:items-start">
            <div className="max-w-md">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent-ink">For you</p>
              <h3 className="mt-3 text-[28px] font-semibold leading-[1.05] tracking-tighter">Not sure where to start?</h3>
              <p className="mt-4 text-[15px] leading-relaxed text-fg-muted">
                Your For you feed mixes all eight, ranked against your resume
                {total ? `, from ${total.toLocaleString()} open listings right now` : ""}.
              </p>
            </div>
            <Link
              href={signedIn ? "/dashboard" : "/signup"}
              className="group inline-flex h-12 shrink-0 items-center gap-2 self-start rounded-2xl bg-fg px-5 text-[15px] font-semibold text-bg transition-transform active:scale-[0.98] md:self-auto lg:self-start"
            >
              {signedIn ? "Open your feed" : "Create free account"}
              <ArrowRight size={16} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
