import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { ContactSection } from "@/components/landing/contact-section";
import { FaqSection } from "@/components/landing/faq";
import { CategoriesSection } from "@/components/landing/categories-section";
import { Hero } from "@/components/landing/hero";
import { HowItWorksCanvas } from "@/components/landing/how-it-works-canvas";
import { Nav } from "@/components/landing/nav";
import { PricingSection } from "@/components/landing/pricing-section";
import { SourcesSection } from "@/components/landing/sources-section";
import { SiteFooter } from "@/components/landing/site-footer";
import { SectionHeading } from "@/components/landing/section-heading";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { Reveal } from "@/components/landing/reveal";
import { createClient } from "@/lib/supabase/server";
import type { PreviewItem } from "@/components/landing/feed-preview";
import { CATEGORIES, type Category } from "@/lib/types";

/**
 * Categories shown in the hero's live preview, one real open listing each. Internships are left
 * out: today's internship feed (Arbeitnow) is mostly German-language ads, a poor first example
 * for students in Pakistan, while Events has real Pakistani university events.
 */
const PREVIEW_CATEGORIES: Category[] = ["hackathons", "events", "research", "competitions", "scholarships"];

async function getLandingData() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return { signedIn: false, counts: null, preview: null };
  try {
    const supabase = await createClient();
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000));
    // "Open" means still open: deadline not passed and not already finished.
    const nowIso = new Date().toISOString();
    const open = <T extends { or: (f: string) => T }>(q: T) =>
      q.or(`deadline.is.null,deadline.gt.${nowIso}`).or(`ends_at.is.null,ends_at.gt.${nowIso}`);
    const [{ data: auth }, previewRows, ...counts] = await Promise.race([timeout, Promise.all([
      supabase.auth.getUser(),
      Promise.all(
        PREVIEW_CATEGORIES.map((c) =>
          open(
            supabase
              .from("opportunities")
              .select("id, title, organization, category, location, is_remote, tags")
              .eq("category", c)
              // At least two days left, so the preview never advertises something about to close.
              .or(`deadline.is.null,deadline.gt.${new Date(Date.now() + 2 * 86_400_000).toISOString()}`),
          )
            .order("deadline", { ascending: true, nullsFirst: false })
            .limit(15),
        ),
      ),
      ...CATEGORIES.map((c) =>
        open(supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("category", c)),
      ),
    ])]);
    const map = Object.fromEntries(CATEGORIES.map((c, i) => [c, counts[i]?.count ?? 0])) as Record<Category, number>;
    const total = Object.values(map).reduce((a, b) => a + b, 0);
    // Per category: prefer a listing in Pakistan, then a remote one; skip India-only; else the soonest.
    const preview: PreviewItem[] = previewRows
      .flatMap((r) => {
        const rows = (r.data ?? []).filter((o) => !/\bindia\b/i.test(o.title));
        const pick =
          rows.find((o) => (o.tags as string[] | null)?.includes("pakistan")) ??
          rows.find((o) => o.is_remote) ?? // open to anyone, wherever they are
          rows[0];
        return pick ? [pick] : [];
      })
      .map((o) => ({
        id: o.id,
        title: o.title,
        org: o.organization ?? "",
        cat: o.category,
        where: o.is_remote && !/online|remote/i.test(o.location ?? "") ? "Remote" : (o.location ?? "Online").split(",").slice(-2).join(",").trim(),
      }));
    return { signedIn: !!auth.user, counts: total > 0 ? map : null, preview: preview.length >= 3 ? preview : null };
  } catch {
    return { signedIn: false, counts: null, preview: null };
  }
}

export default async function Home() {
  const { signedIn, counts, preview } = await getLandingData();
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : null;

  return (
    <div className="relative overflow-x-clip">
      <Nav signedIn={signedIn} />
      <SmoothScroll />

      {/* Hero */}
      <Hero signedIn={signedIn} total={total} preview={preview} />

      {/* Sources */}
      <SourcesSection />

      {/* How it works */}
      <HowItWorksCanvas signedIn={signedIn} />

      {/* Categories */}
      <CategoriesSection counts={counts} total={total} signedIn={signedIn} />

      {/* Pricing */}
      <PricingSection signedIn={signedIn} />

      <FaqSection />

      {/* Contact */}
      <ContactSection />

      {/* Closing CTA: echoes the hero (dark stage, horizon glow, silver headline, glass pill) and hands off to the dark footer */}
      <section aria-labelledby="cta-title" className="px-3 pb-3 pt-4 md:px-4">
        <SectionHeading eyebrow="Get started" />
        <Reveal className="mx-auto mt-6 max-w-6xl">
          <div className="relative isolate overflow-hidden rounded-[2.5rem] px-6 pb-16 pt-20 text-center text-white md:px-16 md:pb-20 md:pt-24" style={{ background: "oklch(0.135 0.022 172)" }}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-24 -z-10 mx-auto h-64 w-[min(900px,90%)] rounded-[50%] blur-[60px]" style={{ background: "radial-gradient(closest-side, oklch(0.8 0.19 160 / 0.85), oklch(0.62 0.2 162 / 0.45) 55%, transparent 100%)" }} />
            <svg aria-hidden="true" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-full w-full [mask-image:radial-gradient(70%_90%_at_50%_100%,black_30%,transparent_80%)]">
              <g fill="none" stroke="oklch(0.85 0.12 162 / 0.25)">
                {[0, 1, 2, 3, 4].map((i) => (
                  <path key={i} d={`M${100 + i * 90} 300 V${215 + i * 16} Q${100 + i * 90} ${190 + i * 16} ${130 + i * 90} ${190 + i * 16} H${1070 - i * 90} Q${1100 - i * 90} ${190 + i * 16} ${1100 - i * 90} ${215 + i * 16} V300`} />
                ))}
              </g>
            </svg>
            <h2 id="cta-title" className="mx-auto max-w-3xl bg-clip-text pb-1 text-4xl font-bold leading-[1.06] tracking-[-0.02em] text-transparent md:text-6xl" style={{ backgroundImage: "linear-gradient(rgb(255,255,255) 22.5%, rgba(255,255,255,0.7) 100%)" }}>
              Your next opportunity is probably already posted.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/60">
              Add your resume once and let the feed find it for you, before the deadline does.
            </p>
            <div className="mt-9 flex justify-center">
              <Link
                href={signedIn ? "/dashboard" : "/signup"}
                className="relative inline-flex h-11 items-center gap-2 rounded-full border border-white/10 px-6 text-[15px] text-white/90 transition-colors hover:text-white"
                style={{ backgroundColor: "rgba(255,255,255,0.05)", backgroundImage: "radial-gradient(107.5% 107.5% at 50% 215%, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 100%)" }}
              >
                {signedIn ? "Open your dashboard" : "Create your free feed"}
                <ArrowUpRight size={15} weight="bold" />
                <span aria-hidden="true" className="absolute inset-x-6 -bottom-px h-px bg-gradient-to-r from-transparent via-[oklch(0.85_0.13_162)] to-transparent" />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      <SiteFooter signedIn={signedIn} />
    </div>
  );
}

