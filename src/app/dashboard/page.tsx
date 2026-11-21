import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PencilSimple, Sparkle } from "@phosphor-icons/react/dist/ssr";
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
    <div className="grid gap-12">
      <header className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="text-sm text-fg-muted">{greeting()},</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">{first}</h1>
          <p className="mt-2 max-w-[60ch] text-sm text-fg-muted">
            {matches.length
              ? `${strong.length} strong matches across ${byCat.filter((b) => b.n).length} categories, ranked against your profile.`
              : "We are still collecting opportunities for you."}
          </p>
        </div>
        <dl className="grid grid-cols-2 divide-border overflow-hidden rounded-2xl border border-border bg-surface sm:grid-cols-4 sm:divide-x">
          {stats.map((s) => (
            <div key={s.label} className="px-5 py-3.5">
              <dt className="text-[11px] text-fg-subtle">{s.label}</dt>
              <dd className="mt-0.5 font-mono text-xl font-semibold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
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
        <div className="grid gap-10 xl:grid-cols-[1fr_320px]">
          <div className="grid min-w-0 content-start gap-12">
            <section>
              <SectionHead title="Top matches" sub="The highest-scoring listings across every category" />
              <CardGrid items={matches.slice(0, 6)} saved={saved} showCategory cols="md:grid-cols-2 3xl:grid-cols-3" />
            </section>

            {closing.length > 0 && (
              <section>
                <SectionHead title="Closing this week" sub="Apply or register before these close" />
                <CardGrid items={closing.slice(0, 4)} saved={saved} showCategory cols="md:grid-cols-2 3xl:grid-cols-3" />
              </section>
            )}

            {profile.preferred_categories.map((c) => {
              const items = matches.filter((m) => m.category === c).slice(0, 2);
              if (!items.length) return null;
              return (
                <section key={c}>
                  <SectionHead
                    title={`Best in ${CATEGORY_META[c].label.toLowerCase()}`}
                    action={
                      <Link href={`/dashboard/${c}`} className="flex items-center gap-1 text-sm text-fg-muted hover:text-fg">
                        See all <ArrowRight size={13} />
                      </Link>
                    }
                  />
                  <CardGrid items={items} saved={saved} cols="md:grid-cols-2 3xl:grid-cols-3" />
                </section>
              );
            })}
          </div>

          <aside className="grid content-start gap-4 xl:sticky xl:top-24 xl:self-start">
            <div className="rounded-[1.75rem] border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <div className="flex min-w-0 items-center gap-2.5">
                  <UserAvatar
                    seed={profile.id}
                    name={profile.full_name ?? profile.email}
                    avatarUrl={profile.avatar_url}
                    preset={profile.avatar_preset}
                    size={36}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{profile.full_name ?? "Your profile"}</p>
                    <p className="text-[11px] capitalize text-fg-subtle">{profile.user_type}</p>
                  </div>
                </div>
                <Link href="/dashboard/profile" className="grid size-7 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg" aria-label="Edit profile">
                  <PencilSimple size={14} />
                </Link>
              </div>
              <p className="mt-3 font-semibold leading-snug">{profile.headline || profile.current_level || "Add a headline"}</p>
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
              <p className="text-sm font-medium">Matches by category</p>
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
      )}
    </div>
  );
}

function SectionHead({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {sub && <p className="text-[13px] text-fg-subtle">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
