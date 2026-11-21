import type { Metadata } from "next";
import Link from "next/link";
import { BOT_UA } from "@/lib/sources/polite";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "WayfindBot",
  description: `How ${SITE.name}'s crawler collects public opportunity listings, and how to reach us.`,
};

// Linked from our crawler's User-Agent, so site owners who see it in their logs know who we are.
export default function BotPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-20 md:py-28">
      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent-ink">Crawler</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">WayfindBot</h1>
      <p className="mt-5 leading-relaxed text-fg-muted">
        {SITE.name} lists internships, hackathons, scholarships, courses, contests and events for students, and links every
        listing back to its original page. WayfindBot collects those public listings once a day.
      </p>

      <h2 className="mt-10 text-lg font-semibold">How it behaves</h2>
      <ul className="mt-3 grid list-disc gap-2 pl-5 leading-relaxed text-fg-muted">
        <li>It reads your robots.txt before crawling and never fetches disallowed paths. It honours Crawl-delay.</li>
        <li>It waits at least two seconds between requests to the same site.</li>
        <li>It stops when it meets bot protection (a challenge page, 403 or 429) and does not try to get around it.</li>
        <li>It does not log in, solve CAPTCHAs, or collect personal data about people.</li>
        <li>It stores facts (title, dates, location, organiser) with a short summary in our own words, and links to you for the details.</li>
        <li>Where a site offers an official API, we use that instead of crawling pages.</li>
      </ul>

      <h2 className="mt-10 text-lg font-semibold">User agent</h2>
      <p className="mt-3 break-words rounded-xl bg-surface-2 px-4 py-3 font-mono text-[13px] text-fg-muted">{BOT_UA}</p>

      <h2 className="mt-10 text-lg font-semibold">Opting out</h2>
      <p className="mt-3 leading-relaxed text-fg-muted">
        Add <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[13px]">User-agent: WayfindBot</code> with{" "}
        <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[13px]">Disallow: /</code> to your robots.txt and
        we stop on the next run. Our crawler also follows rules you set for all bots.
      </p>

      <p className="mt-12 text-sm">
        <Link href="/" className="text-accent-ink hover:underline">
          ← Back to {SITE.name}
        </Link>
      </p>
    </main>
  );
}
