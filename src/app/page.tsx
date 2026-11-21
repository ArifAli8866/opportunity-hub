import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { FaqSection } from "@/components/landing/faq";
import { CategoriesSection } from "@/components/landing/categories-section";
import { Hero } from "@/components/landing/hero";
import { HowItWorksCanvas } from "@/components/landing/how-it-works-canvas";
import { Nav } from "@/components/landing/nav";
import { PricingSection } from "@/components/landing/pricing-section";
import { SiteFooter } from "@/components/landing/site-footer";
import { Reveal } from "@/components/landing/reveal";
import { buttonClass } from "@/components/ui/button";
import { LogoCloud, type Logo } from "@/components/ui/logo-cloud-3";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES, type Category } from "@/lib/types";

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

export default async function Home() {
  const { signedIn, counts } = await getLandingData();
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : null;

  return (
    <div className="relative overflow-x-clip">
      <Nav signedIn={signedIn} />

      {/* Hero */}
      <Hero signedIn={signedIn} total={total} />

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
      <HowItWorksCanvas signedIn={signedIn} />

      {/* Categories */}
      <CategoriesSection counts={counts} total={total} signedIn={signedIn} />

      {/* Pricing */}
      <PricingSection signedIn={signedIn} />

      <FaqSection />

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

      <SiteFooter signedIn={signedIn} />
    </div>
  );
}

