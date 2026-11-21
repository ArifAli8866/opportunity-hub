import Link from "next/link";
import { ArrowRight, ArrowUpRight, BellRinging, Check, FileText, Sparkle, Target } from "@phosphor-icons/react/dist/ssr";
import { CategoryIcon } from "@/components/category-icon";
import { Faq } from "@/components/landing/faq";
import { FeedPreview } from "@/components/landing/feed-preview";
import { Nav } from "@/components/landing/nav";
import { ResumeParseDemo } from "@/components/landing/resume-parse-demo";
import { Reveal } from "@/components/landing/reveal";
import { LogoMark } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { LogoCloud, type Logo } from "@/components/ui/logo-cloud-3";
import HalftoneWordmarkFooter, { type FooterColumn } from "@/components/ui/halftone-wordmark-footer";
import { CATEGORY_META } from "@/lib/categories";
import { SITE } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES, type Category } from "@/lib/types";
import { cn } from "@/lib/utils";

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Explore",
    links: [
      { label: "Internships", href: "/dashboard/internships" },
      { label: "Hackathons", href: "/dashboard/hackathons" },
      { label: "Scholarships", href: "/dashboard/scholarships" },
      { label: "Research", href: "/dashboard/research" },
    ],
  },
  {
    title: "Product",
    links: [
      { label: "How it works", href: "#how" },
      { label: "Pricing", href: "#pricing" },
      { label: "FAQ", href: "#faq" },
      { label: "Sign up", href: "/signup" },
    ],
  },
  {
    title: "Sources",
    links: [
      { label: "Devpost", href: "https://devpost.com/hackathons", external: true },
      { label: "Codeforces", href: "https://codeforces.com/contests", external: true },
      { label: "Coursera", href: "https://www.coursera.org", external: true },
      { label: "Remotive", href: "https://remotive.com", external: true },
    ],
  },
];

async function getLandingData() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return { signedIn: false, counts: null };
  try {
    const supabase = await createClient();
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000));
    const [{ data: auth }, ...counts] = await Promise.race([timeout, Promise.all([
      supabase.auth.getUser(),
      ...CATEGORIES.map((c) =>
        supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("category", c),
      ),
    ])]);
    const map = Object.fromEntries(CATEGORIES.map((c, i) => [c, counts[i]?.count ?? 0])) as Record<Category, number>;
    const total = Object.values(map).reduce((a, b) => a + b, 0);
    return { signedIn: !!auth.user, counts: total > 0 ? map : null };
  } catch {
    return { signedIn: false, counts: null };
  }
}

// Sites the sync actually pulls from (src/lib/sources). Logos are Simple Icons SVGs in /public/logos.
const SOURCE_LOGOS: Logo[] = [
  { name: "Devpost", src: "/logos/devpost.svg" },
  { name: "Codeforces", src: "/logos/codeforces.svg" },
  { name: "LeetCode", src: "/logos/leetcode.svg" },
  { name: "CodeChef", src: "/logos/codechef.svg" },
  { name: "Coursera", src: "/logos/coursera.svg" },
  { name: "Remotive" },
  { name: "freeCodeCamp", src: "/logos/freecodecamp.svg" },
  { name: "Kaggle", src: "/logos/kaggle.svg" },
  { name: "Arbeitnow" },
  { name: "Google", src: "/logos/google.svg" },
  { name: "Khan Academy", src: "/logos/khanacademy.svg" },
  { name: "DAAD" },
  { name: "Harvard CS50" },
  { name: "Mitacs" },
  { name: "ICPC" },
];

const BENTO: { cat: Category; span: string }[] = [
  { cat: "internships", span: "md:col-span-2 md:row-span-2" },
  { cat: "hackathons", span: "md:col-span-2" },
  { cat: "scholarships", span: "" },
  { cat: "research", span: "" },
  { cat: "courses", span: "md:col-span-2" },
  { cat: "competitions", span: "" },
  { cat: "jobs", span: "" },
];

export default async function Home() {
  const { signedIn, counts } = await getLandingData();
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : null;

  return (
    <div className="relative overflow-x-clip">
      <Nav signedIn={signedIn} />

      {/* Hero */}
      <section className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-14 md:min-h-[calc(100dvh-80px)] md:grid-cols-[1.05fr_1fr] md:pt-6">
        <div className="pointer-events-none absolute inset-0 -z-10 dot-grid opacity-50 [mask-image:radial-gradient(ellipse_at_70%_40%,black,transparent_65%)]" />
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs text-fg-muted">
            <Sparkle size={12} weight="fill" className="text-accent" />
            {total ? `${total.toLocaleString()} open opportunities right now` : "Matched to your resume with Gemini"}
          </span>
          <h1 className="mt-6 text-[2.6rem] font-semibold leading-[1.02] tracking-tighter text-balance md:text-6xl">
            Stop searching ten sites.
            <span className="text-fg-subtle"> Get the openings that fit you.</span>
          </h1>
          <p className="mt-6 max-w-[52ch] text-base leading-relaxed text-fg-muted md:text-lg">
            Upload your resume once. {SITE.name} reads it, then ranks internships, research programs, hackathons,
            scholarships, courses and coding contests by how well they match you, and tells you when a new one shows up.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href={signedIn ? "/dashboard" : "/signup"} className={buttonClass("primary", "lg", "group")}>
              {signedIn ? "Open dashboard" : "Create free account"}
              <ArrowRight size={16} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a href="#how" className={buttonClass("outline", "lg")}>
              See how it works
            </a>
          </div>
          <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-fg-subtle">
            {["Free to use", "Google or GitHub sign-in", "PDF, Word or manual setup"].map((t) => (
              <span key={t} className="flex items-center gap-1.5">
                <Check size={13} weight="bold" className="text-accent" /> {t}
              </span>
            ))}
          </p>
        </Reveal>
        <Reveal delay={0.15} className="md:pl-6">
          <FeedPreview />
        </Reveal>
      </section>

      {/* Sources */}
      <section aria-labelledby="sources-title" className="relative isolate overflow-hidden border-y border-border bg-surface/50 px-4 py-14 md:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-1/2 left-1/2 -z-10 h-[120vmin] w-[120vmin] -translate-x-1/2 rounded-b-full bg-[radial-gradient(ellipse_at_center,var(--accent-soft),transparent_50%)] opacity-70 blur-[30px]"
        />
        <div className="relative mx-auto max-w-3xl">
          <h2 id="sources-title" className="mb-5 text-center text-xl font-medium tracking-tight md:text-3xl">
            <span className="text-fg-muted">Pulling from {SOURCE_LOGOS.length}+ sources.</span>
            <br />
            <span className="font-semibold text-fg">Refreshed every day, in one feed.</span>
          </h2>
          <div className="mx-auto my-5 h-px max-w-sm bg-border [mask-image:linear-gradient(to_right,transparent,black,transparent)]" />
          <LogoCloud logos={SOURCE_LOGOS} />
          <div className="mt-5 h-px bg-border [mask-image:linear-gradient(to_right,transparent,black,transparent)]" />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-24 md:py-32">
        <Reveal className="max-w-2xl">
          <p className="text-sm font-medium text-accent-ink">How it works</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">Three minutes to set up. Then the feed comes to you.</h2>
        </Reveal>

        <div className="mt-16 grid gap-20">
          <div className="grid items-center gap-10 md:grid-cols-2">
            <Reveal>
              <Step n="01" icon={<FileText size={18} />} title="Sign up and add your resume">
                Upload a PDF or Word (.doc, .docx) file of your CV and Gemini fills in your profile: skills, education, level and
                interests. No resume? Answer a few questions instead. You can edit everything before saving.
              </Step>
            </Reveal>
            <Reveal delay={0.1}>
              <ResumeParseDemo />
            </Reveal>
          </div>

          <div className="grid items-center gap-10 md:grid-cols-2">
            <Reveal className="md:order-2">
              <Step n="02" icon={<Target size={18} />} title="Everything ranked by fit">
                Every listing gets a 0–100 match score from your skills, the categories you follow, location, remote
                preference and deadline. Students do not get senior roles. Open any listing for an AI read on where you
                stand and what to do next.
              </Step>
            </Reveal>
            <Reveal delay={0.1} className="md:order-1">
              <MatchExplainer />
            </Reveal>
          </div>

          <div className="grid items-center gap-10 md:grid-cols-2">
            <Reveal>
              <Step n="03" icon={<BellRinging size={18} />} title="Get told when something fits">
                We sync every source daily. When a new listing scores above 70 for you, it shows up in your notifications.
                Email alerts are coming next.
              </Step>
            </Reveal>
            <Reveal delay={0.1}>
              <NotificationStack />
            </Reveal>
          </div>
        </div>
      </section>

      {/* Categories bento */}
      <section id="categories" className="scroll-mt-24 border-t border-border bg-bg-subtle/60">
        <div className="mx-auto max-w-6xl px-4 py-24 md:py-32">
          <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-accent-ink">One feed, seven tabs</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">Built for students. Useful for professionals.</h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-fg-muted">
              Students see internships, scholarships and beginner-friendly contests first. Professionals see roles,
              research and courses for the skills they are missing.
            </p>
          </Reveal>

          <div className="mt-14 grid auto-rows-[minmax(150px,auto)] gap-3 md:grid-cols-4">
            {BENTO.map(({ cat, span }, i) => (
              <Reveal key={cat} delay={i * 0.05} className={cn(span)}>
                <div className="group flex h-full flex-col justify-between rounded-[1.75rem] border border-border bg-surface p-6 transition-[border-color,transform] duration-300 ease-out-expo hover:-translate-y-0.5 hover:border-border-strong">
                  <div className="flex items-start justify-between">
                    <span className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-fg transition-colors group-hover:bg-accent-soft group-hover:text-accent-ink">
                      <CategoryIcon category={cat} className="size-5" />
                    </span>
                    {counts && (
                      <span className="font-mono text-xs tabular-nums text-fg-subtle">
                        {counts[cat].toLocaleString()} open
                      </span>
                    )}
                  </div>
                  <div className="mt-8">
                    <h3 className={cn("font-semibold tracking-tight", i === 0 ? "text-2xl" : "text-lg")}>
                      {CATEGORY_META[cat].label}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{CATEGORY_META[cat].blurb}</p>
                    {i === 0 && (
                      <div className="mt-6 flex flex-wrap gap-1.5">
                        {["Remote", "Paid", "Summer 2027", "Beginner friendly", "AI / ML"].map((t) => (
                          <span key={t} className="rounded-lg border border-border px-2 py-1 text-xs text-fg-muted">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-24 md:py-32">
        <Reveal className="max-w-xl">
          <p className="text-sm font-medium text-accent-ink">Pricing</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">Free covers almost everything.</h2>
        </Reveal>
        <div className="mt-14 grid gap-4 md:grid-cols-[1fr_1.15fr]">
          <Reveal>
            <Plan
              name="Free"
              price="$0"
              note="forever"
              features={[
                "All seven categories, every source",
                "Resume analysis with Gemini",
                "Match scores and in-app notifications",
                "Save and track applications",
                "5 AI fit analyses per day",
              ]}
              cta={<Link href="/signup" className={buttonClass("outline", "lg", "w-full")}>Start free</Link>}
            />
          </Reveal>
          <Reveal delay={0.08}>
            <Plan
              highlight
              name="Pro"
              price="$4"
              note="per month, coming soon"
              features={[
                "Everything in Free",
                "Unlimited AI fit analyses",
                "Daily email digest of new matches",
                "Deadline reminders",
                "Resume feedback per opportunity",
              ]}
              cta={<Link href="/signup" className={buttonClass("accent", "lg", "w-full")}>Join and get notified</Link>}
            />
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto grid max-w-6xl scroll-mt-24 gap-10 px-4 pb-24 md:grid-cols-[1fr_2fr] md:pb-32">
        <Reveal>
          <h2 className="text-3xl font-semibold tracking-tight">Questions</h2>
          <p className="mt-3 text-sm text-fg-muted">The short version of how {SITE.name} works.</p>
        </Reveal>
        <Reveal delay={0.08}>
          <Faq />
        </Reveal>
      </section>

      {/* CTA */}
      <section className="px-4 pb-16">
        <Reveal className="mx-auto max-w-6xl">
          <div className="relative overflow-hidden rounded-[2.5rem] bg-fg px-8 py-16 text-bg md:px-16 md:py-20">
            <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-accent/30 blur-3xl" />
            <div className="relative grid items-end gap-8 md:grid-cols-[1.5fr_1fr]">
              <h2 className="text-3xl font-semibold leading-tight tracking-tight md:text-5xl">
                Your next internship is probably already posted.
              </h2>
              <div className="md:justify-self-end">
                <Link href={signedIn ? "/dashboard" : "/signup"} className={buttonClass("accent", "lg", "group")}>
                  {signedIn ? "Go to dashboard" : "Find it now"}
                  <ArrowUpRight size={16} weight="bold" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <HalftoneWordmarkFooter
        wordmark={SITE.name.toLowerCase()}
        label={<><LogoMark className="size-5" /> {SITE.name}</>}
        meta={
          <>
            <span>One feed for every opportunity</span>
            <span>© {new Date().getFullYear()} · Built for students</span>
          </>
        }
        columns={FOOTER_COLUMNS}
        note="Listings link to and belong to their original sources"
        palette={{ background: "var(--bg-subtle)", ink: "var(--fg)", dot: "var(--fg)", warm: "var(--accent)" }}
        fontFamily="var(--font-geist-sans)"
        monoFamily="var(--font-geist-mono)"
        height="auto"
        className="border-t border-border pb-[clamp(190px,30vw,360px)]"
      />
    </div>
  );
}

function Step({ n, icon, title, children }: { n: string; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="max-w-md">
      <div className="flex items-center gap-3">
        <span className="font-mono text-sm text-fg-subtle">{n}</span>
        <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-ink">{icon}</span>
      </div>
      <h3 className="mt-5 text-2xl font-semibold tracking-tight">{title}</h3>
      <p className="mt-3 leading-relaxed text-fg-muted">{children}</p>
    </div>
  );
}

function MatchExplainer() {
  const rows = [
    { label: "Skills overlap", note: "python, pytorch, computer vision", v: 55 },
    { label: "Follows research", note: "category you picked", v: 20 },
    { label: "Remote", note: "you are open to remote", v: 10 },
    { label: "Closes in 12 days", note: "timely", v: 8 },
  ];
  return (
    <div className="rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft">
      <div className="flex items-baseline justify-between">
        <p className="text-[13px] font-medium">Why this scored 93</p>
        <span className="font-mono text-2xl font-semibold tabular-nums text-accent-ink">93</span>
      </div>
      <div className="mt-5 grid gap-4">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="flex justify-between text-xs">
              <span className="font-medium">{r.label}</span>
              <span className="font-mono text-fg-subtle">+{r.v}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-accent" style={{ width: `${(r.v / 55) * 100}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-fg-subtle">{r.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function NotificationStack() {
  const items = [
    { t: "88% match: Data Science Intern", s: "Matches your skills: python, sql", time: "2m" },
    { t: "Hackathon near you: Build for Karachi", s: "Located in Karachi, Pakistan", time: "1h" },
    { t: "LeetCode Weekly Contest starts tomorrow", s: "Beginner friendly", time: "5h" },
  ];
  return (
    <div className="relative grid gap-2.5">
      {items.map((n, i) => (
        <div
          key={n.t}
          className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 shadow-soft"
          style={{ marginLeft: `${i * 18}px`, opacity: 1 - i * 0.18 }}
        >
          <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", i === 0 ? "bg-accent" : "bg-border-strong")} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{n.t}</p>
            <p className="truncate text-xs text-fg-subtle">{n.s}</p>
          </div>
          <span className="font-mono text-[11px] text-fg-subtle">{n.time}</span>
        </div>
      ))}
    </div>
  );
}

function Plan({
  name,
  price,
  note,
  features,
  cta,
  highlight,
}: {
  name: string;
  price: string;
  note: string;
  features: string[];
  cta: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-full flex-col rounded-[2rem] border p-8",
        highlight ? "border-accent/40 bg-surface shadow-soft" : "border-border bg-surface/60",
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{name}</h3>
        {highlight && <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-ink">Coming soon</span>}
      </div>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="text-5xl font-semibold tracking-tight">{price}</span>
        <span className="text-sm text-fg-subtle">{note}</span>
      </p>
      <ul className="mb-8 mt-8 grid gap-3 text-sm">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2.5">
            <Check size={15} weight="bold" className="mt-0.5 shrink-0 text-accent" />
            <span className="text-fg-muted">{f}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto">{cta}</div>
    </div>
  );
}
