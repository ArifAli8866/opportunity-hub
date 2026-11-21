import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin, PencilSimple, Sparkle, Timer } from "@phosphor-icons/react/dist/ssr";
import { CategoryIcon } from "@/components/category-icon";
import { CardGrid } from "@/components/dashboard/card-grid";
import { EmptyState } from "@/components/dashboard/empty-state";
import { buttonClass } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { CATEGORY_META } from "@/lib/categories";
import { getSavedMap, getTopMatches } from "@/lib/queries";
import { requireProfile } from "@/lib/session";
import { CATEGORIES } from "@/lib/types";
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
  const [matches, saved] = await Promise.all([getTopMatches(supabase, profile.id, 300), getSavedMap(supabase, profile.id)]);

  const first = profile.full_name?.split(" ")[0] ?? "there";
  const strong = matches.filter((m) => m.score >= 70);
  const closing = matches
    .filter((m) => (daysUntil(m.deadline) ?? Infinity) < 7)
    .sort((a, b) => +new Date(a.deadline!) - +new Date(b.deadline!));
  const byCat = CATEGORIES.map((c) => ({ c, n: matches.filter((m) => m.category === c).length }));
  const maxCat = Math.max(1, ...byCat.map((b) => b.n));
  const savedCount = Object.keys(saved).length;
  const ai = profile.ai_profile;

  const stats = [
    { label: "Matches", value: matches.length },
    { label: "Strong (70+)", value: strong.length },
    { label: "Closing in 7 days", value: closing.length },
    { label: "Saved", value: savedCount },
  ];

  return (
    <div className="grid gap-10">
      {/* Welcome panel: who you are and where you stand, set apart from the card sections. */}
      <header className="@container relative overflow-hidden rounded-[1.75rem] bg-surface p-5 shadow-[var(--shadow)] ring-1 ring-border sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-[radial-gradient(120%_100%_at_0%_0%,var(--accent-soft),transparent_60%)] opacity-70"
        />
        <div className="relative flex flex-col gap-6 @[60rem]:flex-row @[60rem]:items-center @[60rem]:justify-between">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <UserAvatar
              seed={profile.id}
              name={profile.full_name ?? profile.email}
              avatarUrl={profile.avatar_url}
              preset={profile.avatar_preset}
              size={64}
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
                    <MapPin size={13} className="text-fg-subtle" /> {profile.location}
                  </span>
                )}
                <span className="text-fg-subtle">·</span>
                <span>
                  {matches.length
                    ? `${strong.length} strong matches across ${byCat.filter((b) => b.n).length} categories`
                    : "We are still collecting opportunities for you"}
                </span>
              </p>
            </div>
          </div>
          <dl className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="min-w-[7.5rem] rounded-2xl bg-bg-subtle px-4 py-3 ring-1 ring-border">
                <dt className="whitespace-nowrap text-[11px] font-medium text-fg-subtle">{s.label}</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold leading-none tabular-nums">{s.value}</dd>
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
              <Link href="/dashboard/internships" className={buttonClass("outline")}>
                Browse internships
              </Link>
            </div>
          }
        />
      ) : (
        // The side panel sits beside the cards only when there is room for two card columns next
        // to it; on narrower screens it moves below them, so the cards never get squeezed.
        <div className="@container">
        <div className="grid gap-10 @[66rem]:grid-cols-[1fr_320px]">
          {/* Each section is set off by a rule and an icon heading, so a heading never reads as part
              of the cards above it. */}
          <div className="grid min-w-0 content-start gap-12 [&>section]:min-w-0 [&>section+section]:border-t [&>section+section]:border-border [&>section+section]:pt-10">
            <section>
              <SectionHead icon={<Sparkle size={18} weight="duotone" />} title="Top matches" count={matches.length} sub="The highest-scoring listings across every category" />
              <CardGrid items={matches.slice(0, 6)} saved={saved} showCategory />
            </section>

            {closing.length > 0 && (
              <section>
                <SectionHead icon={<Timer size={18} weight="duotone" />} title="Closing this week" count={closing.length} sub="Apply or register before these close" />
                <CardGrid items={closing.slice(0, 6)} saved={saved} showCategory className={FULL_ROWS} />
              </section>
            )}

            {profile.preferred_categories.map((c) => {
              const all = matches.filter((m) => m.category === c);
              const items = all.slice(0, 3);
              if (!items.length) return null;
              return (
                <section key={c}>
                  <SectionHead
                    icon={<CategoryIcon category={c} className="size-[18px]" />}
                    title={`Best in ${CATEGORY_META[c].label.toLowerCase()}`}
                    count={all.length}
                    sub={CATEGORY_META[c].blurb}
                    action={
                      <Link
                        href={`/dashboard/${c}`}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-surface px-3.5 text-[13px] font-medium text-fg-muted ring-1 ring-border transition-colors hover:bg-surface-2 hover:text-fg"
                      >
                        See all <ArrowRight size={13} />
                      </Link>
                    }
                  />
                  <CardGrid items={items} saved={saved} className={FULL_ROWS} />
                </section>
              );
            })}
          </div>

          <aside className="grid content-start gap-4 @[40rem]:grid-cols-2 @[66rem]:sticky @[66rem]:top-24 @[66rem]:grid-cols-1 @[66rem]:self-start">
            <div className="rounded-[1.75rem] border border-border bg-surface p-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <p className="text-sm font-semibold">Your profile</p>
                <Link
                  href="/dashboard/profile"
                  className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                >
                  <PencilSimple size={13} /> Edit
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
                    <Sparkle size={12} weight="fill" /> Worth building next
                  </p>
                  <ul className="mt-1.5 grid gap-1 text-xs leading-relaxed text-fg-muted">
                    {ai.gaps.slice(0, 3).map((g) => (
                      <li key={g}>{g}</li>
                    ))}
                  </ul>
                  <Link href="/dashboard/courses" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent-ink">
                    Find courses <ArrowRight size={11} />
                  </Link>
                </div>
              ) : null}
            </div>

            <div className="rounded-[1.75rem] border border-border bg-surface p-5">
              <p className="border-b border-border pb-3 text-sm font-semibold">Matches by category</p>
              <ul className="mt-4 grid gap-2.5">
                {byCat.map(({ c, n }) => (
                  <li key={c}>
                    <Link href={`/dashboard/${c}`} className="group grid grid-cols-[18px_1fr_auto] items-center gap-2.5">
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
  icon,
  title,
  count,
  sub,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  count?: number;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3.5">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink ring-1 ring-accent/15">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="flex items-center gap-2.5 text-xl font-semibold tracking-tight">
            {title}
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
