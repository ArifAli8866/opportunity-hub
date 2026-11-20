import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { CardGrid } from "@/components/dashboard/card-grid";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Filters } from "@/components/dashboard/filters";
import { buttonClass } from "@/components/ui/button";
import { CATEGORY_META, isCategory } from "@/lib/categories";
import { getSavedMap, listCategory } from "@/lib/queries";
import { requireProfile } from "@/lib/session";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/dashboard/[category]">): Promise<Metadata> {
  const { category } = await params;
  return { title: isCategory(category) ? CATEGORY_META[category].label : "Not found" };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/dashboard/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) as string | undefined;

  const { supabase, profile } = await requireProfile();
  const sort = one("sort");
  const [result, saved] = await Promise.all([
    listCategory(supabase, profile, category, {
      q: one("q"),
      sort: sort === "deadline" || sort === "newest" ? sort : "match",
      remote: !!one("remote"),
      free: !!one("free"),
      page: Number(one("page") ?? 1) || 1,
    }),
    getSavedMap(supabase, profile.id),
  ]);
  const meta = CATEGORY_META[category];

  const pageHref = (p: number) => {
    const s = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
    s.set("page", String(p));
    return `?${s.toString()}`;
  };

  return (
    <div className="grid gap-8">
      <header className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
          <CategoryIcon category={category} className="size-6" weight="duotone" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{meta.label}</h1>
          <p className="mt-1 text-sm text-fg-muted">{meta.blurb} Ranked by how well each one fits you.</p>
        </div>
      </header>

      <Suspense>
        <Filters total={result.total} />
      </Suspense>

      {result.items.length === 0 ? (
        <EmptyState
          title={`No ${meta.label.toLowerCase()} found`}
          body="Try removing a filter or searching for something broader. New listings are added every day."
          action={
            <Link href={`/dashboard/${category}`} className={buttonClass("outline")}>
              Clear filters
            </Link>
          }
        />
      ) : (
        <CardGrid items={result.items} saved={saved} />
      )}

      {result.pages > 1 && (
        <nav className="flex items-center justify-center gap-1" aria-label="Pagination">
          {Array.from({ length: result.pages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === result.pages || Math.abs(p - result.page) <= 2)
            .map((p, i, arr) => (
              <span key={p} className="flex items-center gap-1">
                {i > 0 && p - arr[i - 1]! > 1 && <span className="px-1 text-fg-subtle">…</span>}
                <Link
                  href={pageHref(p)}
                  scroll
                  className={cn(
                    "grid size-9 place-items-center rounded-xl font-mono text-xs tabular-nums transition-colors",
                    p === result.page ? "bg-fg text-bg" : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                  )}
                >
                  {p}
                </Link>
              </span>
            ))}
        </nav>
      )}
    </div>
  );
}
