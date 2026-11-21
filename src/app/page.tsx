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
import { Reveal } from "@/components/landing/reveal";
import { buttonClass } from "@/components/ui/button";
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

