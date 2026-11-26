import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin, PencilSimple, Sparkle, Timer } from "@phosphor-icons/react/dist/ssr";
import { CategoryIcon } from "@/components/category-icon";
import { CardGrid } from "@/components/dashboard/card-grid";
import { EmptyState } from "@/components/dashboard/empty-state";
import { buttonClass } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { CATEGORY_META, getAllowedCategories } from "@/lib/categories";
import { getSavedMap, getTopMatches } from "@/lib/queries";
import { requireProfile } from "@/lib/session";
import { cn, daysUntil } from "@/lib/utils";

export const metadata: Metadata = { title: "For you" };

/**
 * Short home rows never end on a lone card: whatever the column count, cards that would sit
 * alone in an unfinished last row are hidden (2 columns: the odd one out; 3 columns: the
 * 1 or 2 left over). The first row always shows.
 */
const FULL_ROWS =
  "@[44rem]:@max-[66rem]:[&>*:nth-child(2n+3):last-child]:hidden @[66rem]:[&>*:nth-child(3n+4):nth-last-child(-n+2)]:hidden @[66rem]:[&>*:nth-child(3n+5):last-child]:hidden";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function DashboardHome() {
  const { supabase, profile } = await requireProfile();
  const allowedCategories = getAllowedCategories(profile.preferred_categories);
  const primaryCat = allowedCategories[0]!;
  const [matches, saved] = await Promise.all([
    getTopMatches(supabase, profile.id, 300, profile),
    getSavedMap(supabase, profile.id, profile),
  ]);

  const first = profile.full_name?.split(" ")[0] ?? "there";
  const strong = matches.filter((m) => m.score >= 70);
  const allClosing = matches
    .filter((m) => (daysUntil(m.deadline) ?? Infinity) < 7)
    .sort((a, b) => +new Date(a.deadline!) - +new Date(b.deadline!));
  const byCat = allowedCategories.map((c) => ({ c, n: matches.filter((m) => m.category === c).length }));
  const activeCatCount = byCat.filter((b) => b.n).length;
  const maxCat = Math.max(1, ...byCat.map((b) => b.n));
  const savedCount = Object.keys(saved).length;
  const ai = profile.ai_profile;

  // Deduplicate displayed listings across sections so the same card is not repeated back-to-back.
  const shownIds = new Set<string>();
  const topMatches = matches.slice(0, 6);
  for (const m of topMatches) shownIds.add(m.id);

  const closingUnique = allClosing.filter((m) => !shownIds.has(m.id)).slice(0, 6);
  for (const m of closingUnique) shownIds.add(m.id);

  const categorySections = allowedCategories
    .map((c) => {
      const all = matches.filter((m) => m.category === c);
      const unique = all.filter((m) => !shownIds.has(m.id)).slice(0, 3);
      for (const m of unique) shownIds.add(m.id);
      return { c, total: all.length, items: unique };
    })
    .filter((s) => s.items.length > 0);

  const stats = [
    { label: "Matches", value: matches.length },
    { label: "Strong (70+)", value: strong.length },
    { label: "Closing soon", value: allClosing.length },
    { label: "Saved", value: savedCount },
  ];

  return (
    <div className="grid gap-8 sm:gap-10">
      {/* Welcome panel: who you are and where you stand, set apart from the card sections. */}
      <header className="@container relative overflow-hidden rounded-[1.75rem] bg-surface p-4 shadow-[var(--shadow)] ring-1 ring-border sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-[radial-gradient(120%_100%_at_0%_0%,var(--accent-soft),transparent_60%)] opacity-70"
        />
        <div className="relative flex flex-col gap-5 @[60rem]:flex-row @[60rem]:items-center @[60rem]:justify-between sm:gap-6">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-5">
            <UserAvatar
              seed={profile.id}
              name={profile.full_name ?? profile.email}
              avatarUrl={profile.avatar_url}
              preset={profile.avatar_preset}
              size={60}
              className="shrink-0 rounded-2xl ring-4 ring-surface"
            />
            <div className="min-w-0">
              <p className="text-sm text-fg-muted">{greeting()},</p>
              <h1 className="truncate text-2xl font-semibold tracking-tight sm:text-3xl">{first}</h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-fg-muted">
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium capitalize text-accent-ink">
                  {profile.user_type}
                </span>
                {profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={13} className="text-fg-subtle" aria-hidden="true" /> {profile.location}
                  </span>
                )}
                <span className="text-fg-subtle" aria-hidden="true">·</span>
                <span>
                  {matches.length
                    ? `${strong.length} strong matches across ${activeCatCount} ${activeCatCount === 1 ? "category" : "categories"}`
                    : "We are still collecting opportunities for you"}
                </span>
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 @[60rem]:shrink-0">
            {stats.map((s) => (
              <div key={s.label} className="min-w-0 rounded-2xl bg-bg-subtle px-3.5 py-3 ring-1 ring-border sm:px-4">
                <dt className="truncate text-[11px] font-medium text-fg-subtle">{s.label}</dt>
                <dd className="mt-1 font-mono text-xl font-semibold leading-none tabular-nums sm:text-2xl">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      {matches.length === 0 ? (
        <EmptyState
          title="No matches yet"
          body="Either the opportunity database has not been synced yet, or your profile is too narrow. Add more skills and interests, or browse a category directly."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/dashboard/profile" className={buttonClass("primary")}>
                Edit profile
              </Link>
              <Link href={`/dashboard/${primaryCat}`} className={buttonClass("outline")}>
                Browse {CATEGORY_META[primaryCat].label.toLowerCase()}
              </Link>
            </div>
          }
        />
      ) : (
        <div className="@container">
          <div className="grid gap-10 @[66rem]:grid-cols-[1fr_320px]">
            <div className="grid min-w-0 content-start gap-10 sm:gap-12 [&>section]:min-w-0 [&>section+section]:border-t [&>section+section]:border-border [&>section+section]:pt-8 sm:[&>section+section]:pt-10">
              <section aria-labelledby="sec-top-matches">
                <SectionHead
                  id="sec-top-matches"
                  icon={<Sparkle size={18} weight="duotone" />}
                  title="Top matches"
                  count={matches.length}
                  sub={
                    allowedCategories.length === 1
                      ? `The highest-scoring ${CATEGORY_META[primaryCat].label.toLowerCase()} for you`
                      : "The highest-scoring listings across your selected categories"
                  }
                />
                <CardGrid items={topMatches} saved={saved} showCategory />
              </section>

              {closingUnique.length > 0 && (
                <section aria-labelledby="sec-closing">
                  <SectionHead
                    id="sec-closing"
                    icon={<Timer size={18} weight="duotone" />}
                    title="Closing this week"
                    count={closingUnique.length}
                    sub="More deadlines within 7 days not already shown above"
                  />
                  <CardGrid items={closingUnique} saved={saved} showCategory className={FULL_ROWS} />
                </section>
              )}

              {categorySections.map(({ c, total, items }) => (
                <section key={c} aria-labelledby={`sec-cat-${c}`}>
                  <SectionHead
                    id={`sec-cat-${c}`}
                    icon={<CategoryIcon category={c} className="size-[18px]" />}
                    title={`Best in ${CATEGORY_META[c].label.toLowerCase()}`}
                    count={total}
                    sub={CATEGORY_META[c].blurb}
                    action={
                      <Link
                        href={`/dashboard/${c}`}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-surface px-3.5 text-[13px] font-medium text-fg-muted ring-1 ring-border transition-colors hover:bg-surface-2 hover:text-fg"
                      >
                        See all <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    }
                  />
                  <CardGrid items={items} saved={saved} className={FULL_ROWS} />
                </section>
              ))}
            </div>

            <aside className="grid content-start gap-4 @[40rem]:grid-cols-2 @[66rem]:sticky @[66rem]:top-24 @[66rem]:grid-cols-1 @[66rem]:self-start">
              <div className="rounded-[1.75rem] border border-border bg-surface p-5">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <h2 className="text-sm font-semibold">Your profile</h2>
                  <Link
                    href="/dashboard/profile"
                    className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                  >
                    <PencilSimple size={13} aria-hidden="true" /> Edit
                  </Link>
                </div>
                <p className="mt-4 font-semibold leading-snug">{profile.headline || profile.current_level || "Add a headline"}</p>
                {profile.education && <p className="mt-0.5 text-xs text-fg-muted">{profile.education}</p>}
                {ai?.summary && <p className="mt-3 text-[13px] leading-relaxed text-fg-muted">{ai.summary}</p>}
                <div className="mt-4 flex flex-wrap gap-1">
                  {profile.skills.slice(0, 12).map((s) => (
                    <span key={s} className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] text-fg-muted">
                      {s}
                    </span>
                  ))}
                </div>
                {ai?.gaps?.length ? (
                  <div className="mt-5 rounded-2xl bg-accent-soft/50 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-accent-ink">
                      <Sparkle size={12} weight="fill" aria-hidden="true" /> Worth building next
                    </p>
                    <ul className="mt-1.5 grid gap-1 text-xs leading-relaxed text-fg-muted">
                      {ai.gaps.slice(0, 3).map((g) => (
                        <li key={g}>{g}</li>
                      ))}
                    </ul>
                    {allowedCategories.includes("courses") && (
                      <Link href="/dashboard/courses" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent-ink hover:underline">
                        Find courses <ArrowRight size={11} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="rounded-[1.75rem] border border-border bg-surface p-5">
                <h2 className="border-b border-border pb-3 text-sm font-semibold">Matches by category</h2>
                <ul className="mt-4 grid gap-2.5">
                  {byCat.map(({ c, n }) => (
                    <li key={c}>
                      <Link href={`/dashboard/${c}`} className="group grid grid-cols-[18px_1fr_auto] items-center gap-2.5 rounded-lg py-0.5">
                        <CategoryIcon category={c} className="size-4 text-fg-subtle group-hover:text-fg" />
                        <span className="grid gap-1">
                          <span className="text-xs text-fg-muted group-hover:text-fg">{CATEGORY_META[c].label}</span>
                          <span className="h-1 overflow-hidden rounded-full bg-surface-2">
                            <span className={cn("block h-full rounded-full bg-accent")} style={{ width: `${(n / maxCat) * 100}%` }} />
                          </span>
                        </span>
                        <span className="font-mono text-xs tabular-nums text-fg-subtle">{n}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionHead({
  id,
  icon,
  title,
  count,
  sub,
  action,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  count?: number;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6 sm:gap-4">
      <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink ring-1 ring-accent/15 sm:size-11">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 id={id} className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight sm:text-xl">
            <span>{title}</span>
            {count ? (
              <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-fg-muted ring-1 ring-border">
                {count}
              </span>
            ) : null}
          </h2>
          {sub && <p className="mt-0.5 text-[13px] text-fg-muted">{sub}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
