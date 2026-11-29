"use client";

import { Check, Checks, Compass, WarningCircle } from "@phosphor-icons/react";
import { CategoryIcon } from "@/components/category-icon";
import { Field, Input, Textarea } from "@/components/ui/field";
import { TagInput } from "@/components/ui/tag-input";
import { CATEGORY_META } from "@/lib/categories";
import { ALL_TAGS } from "@/lib/skills";
import { CATEGORIES, type Category, type ExperienceItem, type Profile, type ResumeAnalysis } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ProfileDraft = {
  full_name: string;
  user_type: "student" | "professional";
  headline: string;
  current_level: string;
  education: string;
  goals: string;
  location: string;
  country: string;
  open_to_remote: boolean;
  skills: string[];
  interests: string[];
  preferred_categories: Category[];
  experience: ExperienceItem[];
  email_notifications: boolean;
};

export const DEFAULT_CATS: Record<ProfileDraft["user_type"], Category[]> = {
  student: ["internships", "hackathons", "scholarships", "courses", "competitions", "events"],
  professional: ["jobs", "research", "courses", "hackathons"],
};

export function draftFromProfile(p: Partial<Profile> | null): ProfileDraft {
  const type = p?.user_type ?? "student";
  return {
    full_name: p?.full_name ?? "",
    user_type: type,
    headline: p?.headline ?? "",
    current_level: p?.current_level ?? "",
    education: p?.education ?? "",
    goals: p?.goals ?? "",
    location: p?.location ?? "",
    country: p?.country ?? "",
    open_to_remote: p?.open_to_remote ?? true,
    skills: p?.skills ?? [],
    interests: p?.interests ?? [],
    preferred_categories: p?.preferred_categories?.length ? p.preferred_categories : DEFAULT_CATS[type],
    experience: p?.experience ?? [],
    email_notifications: p?.email_notifications ?? true,
  };
}

/** Merge extracted CV fields into a draft without overwriting what the user typed. */
export function mergeAnalysis(d: ProfileDraft, a: ResumeAnalysis): ProfileDraft {
  const pick = (cur: string, next?: string) => (cur.trim() ? cur : next ?? "");
  const union = (x: string[], y: string[]) => [...new Map([...x, ...y].map((s) => [s.toLowerCase(), s])).values()];
  const combinedEducation =
    a.education && a.university && !a.education.toLowerCase().includes(a.university.toLowerCase())
      ? `${a.education} — ${a.university}`
      : a.education || a.university || "";
  const nextType = a.user_type ?? d.user_type;
  const derivedLevel =
    a.education ||
    (typeof a.experience_years === "number" && a.experience_years > 0
      ? `${a.experience_years === 1 ? "1 year" : `${a.experience_years} years`} experience`
      : "");
  const rawLoc = a.location?.trim() ?? "";
  const rawCountry = a.country?.trim() ?? "";
  const cityOnly =
    rawLoc && rawCountry && rawLoc.toLowerCase().endsWith(`, ${rawCountry.toLowerCase()}`)
      ? rawLoc.slice(0, -(rawCountry.length + 2)).trim()
      : rawLoc;

  return {
    ...d,
    full_name: pick(d.full_name, a.full_name),
    user_type: nextType,
    current_level: pick(d.current_level, derivedLevel),
    education: pick(d.education, combinedEducation),
    goals: pick(d.goals, a.goal),
    location: pick(d.location, cityOnly),
    country: pick(d.country, rawCountry),
    skills: union(d.skills, a.skills ?? []),
    interests: union(d.interests, a.interests ?? []),
    preferred_categories: d.preferred_categories.length ? d.preferred_categories : DEFAULT_CATS[nextType],
  };
}

type SectionProps = { draft: ProfileDraft; set: (patch: Partial<ProfileDraft>) => void };

export function AboutSection({
  draft,
  set,
  resetCategoriesOnTypeChange = false,
  avatarSlot,
}: SectionProps & {
  resetCategoriesOnTypeChange?: boolean;
  /** When given (onboarding), the section lays out in two panes on wide screens so it fits one screen. */
  avatarSlot?: React.ReactNode;
}) {
  const split = avatarSlot !== undefined;
  // Onboarding scales its controls with the window height so the step fills the screen without scrolling.
  const fieldSize = split ? "h-[clamp(2.75rem,5.8dvh,3.75rem)] text-[16px]" : undefined;
  const typeEl = (
    <div className="grid gap-2">
      <span className={split ? "text-[15px] font-semibold" : "text-[13px] font-medium"}>I am a</span>
      <div className="grid grid-cols-2 gap-2.5">
        {(["student", "professional"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() =>
              set({
                user_type: t,
                ...(resetCategoriesOnTypeChange && draft.user_type !== t
                  ? { preferred_categories: DEFAULT_CATS[t] }
                  : {}),
              })
            }
            className={cn(
              "rounded-2xl border text-left transition-colors",
              split ? "p-[clamp(0.875rem,2.2dvh,1.5rem)]" : "p-4",
              draft.user_type === t ? "border-accent bg-accent-soft/60" : "border-border bg-surface hover:border-border-strong",
            )}
          >
            <p className="font-medium capitalize">{t}</p>
            <p className="mt-0.5 text-xs text-fg-muted max-lg:text-[13px]">
              {t === "student" ? "Internships, scholarships, contests" : "Jobs, research, upskilling"}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
  const fieldsEl = (
    <div className={cn("grid sm:grid-cols-2", split ? "gap-[clamp(1rem,2.8dvh,2rem)] [&_label]:text-[15px] [&_label]:font-semibold" : "gap-4")}>
      <Field label="Full name" htmlFor="full_name" className={split ? "sm:col-span-2" : undefined}>
        <Input id="full_name" className={cn(fieldSize, split && "text-[17px] font-medium")} value={draft.full_name} onChange={(e) => set({ full_name: e.target.value })} />
      </Field>
      <Field
        label="Current level"
        htmlFor="current_level"
        className={split ? "sm:col-span-2" : undefined}
        hint={draft.user_type === "student" ? "e.g. 3rd year BS Computer Science" : "e.g. Backend engineer, 3 years"}
      >
        <Input id="current_level" className={fieldSize} value={draft.current_level} onChange={(e) => set({ current_level: e.target.value })} />
      </Field>
      <Field label="Education" htmlFor="education" className="sm:col-span-2">
        {split ? (
          // Long degree and university names wrap onto a second line instead of being cut off.
          <Textarea
            id="education"
            rows={2}
            className="min-h-[clamp(2.75rem,5.8dvh,3.75rem)] resize-none py-3 text-[16px] leading-snug [field-sizing:content]"
            value={draft.education}
            placeholder="University, degree, expected graduation"
            onChange={(e) => set({ education: e.target.value })}
          />
        ) : (
          <Input id="education" value={draft.education} placeholder="University, degree, expected graduation" onChange={(e) => set({ education: e.target.value })} />
        )}
      </Field>
      <Field label="City" htmlFor="location">
        <Input id="location" className={fieldSize} value={draft.location} placeholder="Lahore" onChange={(e) => set({ location: e.target.value })} />
      </Field>
      <Field label="Country" htmlFor="country">
        <Input id="country" className={fieldSize} value={draft.country} placeholder="e.g. United States, Germany, Pakistan" onChange={(e) => set({ country: e.target.value })} />
      </Field>
    </div>
  );
  const remoteEl = (
    <label className={cn("flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border bg-surface", split ? "p-[clamp(0.875rem,2.2dvh,1.5rem)]" : "p-4")}>
      <span>
        <span className="block text-sm font-medium">Open to remote and online opportunities</span>
        <span className="text-xs text-fg-muted">Remote roles and online events will rank higher.</span>
      </span>
      <Switch checked={draft.open_to_remote} onChange={(v) => set({ open_to_remote: v })} />
    </label>
  );

  if (!split) {
    return (
      <div className="grid gap-5">
        {typeEl}
        {fieldsEl}
        {remoteEl}
      </div>
    );
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-14">
      <div className="grid content-start gap-[clamp(1.25rem,3dvh,2rem)]">
        {avatarSlot}
        {typeEl}
        {remoteEl}
      </div>
      <div className="grid content-start">{fieldsEl}</div>
    </div>
  );
}

export function SkillsSection({ draft, set }: SectionProps) {
  return (
    <div className="grid gap-6">
      <Field label="Skills" hint="Languages, frameworks, tools. Press Enter after each.">
        <TagInput value={draft.skills} onChange={(v) => set({ skills: v })} suggestions={ALL_TAGS.slice(0, 26)} placeholder="python, react, figma…" />
      </Field>
      <Field label="Interests" hint="Fields you want to work in or learn about.">
        <TagInput
          value={draft.interests}
          onChange={(v) => set({ interests: v })}
          suggestions={["ai", "machine learning", "web development", "data science", "security", "fintech", "healthcare", "sustainability", "research", "open source", "startups", "design"]}
          placeholder="ai, fintech, climate…"
        />
      </Field>
      <Field label="Goals" htmlFor="goals" hint="What are you looking for in the next 6-12 months?">
        <div className="grid gap-1.5">
          <Textarea
            id="goals"
            value={draft.goals}
            placeholder="Land a summer ML internship and get into a funded master's program in Europe."
            onChange={(e) => set({ goals: e.target.value })}
          />
          {draft.goals.trim().length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => set({ goals: "" })}
                className="rounded-lg px-2 py-0.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg max-lg:min-h-10 max-lg:px-3"
              >
                Clear goal
              </button>
            </div>
          )}
        </div>
      </Field>
    </div>
  );
}

export function CategoriesSection({
  draft,
  set,
  recommended,
}: SectionProps & { recommended?: Category[] }) {
  const selectedCount = draft.preferred_categories.length;
  const allSelected = CATEGORIES.every((c) => draft.preferred_categories.includes(c));

  const recommendedList = (
    recommended?.length
      ? recommended.filter((c) => CATEGORIES.includes(c))
      : DEFAULT_CATS[draft.user_type]
  );
  const recommendedSet = new Set(recommendedList);
  const isRecommendedSelected =
    recommendedList.length > 0 &&
    selectedCount === recommendedList.length &&
    recommendedList.every((c) => draft.preferred_categories.includes(c));

  const toggle = (c: Category) =>
    set({
      preferred_categories: draft.preferred_categories.includes(c)
        ? draft.preferred_categories.filter((x) => x !== c)
        : CATEGORIES.filter((x) => x === c || draft.preferred_categories.includes(x)),
    });

  const toggleAll = () =>
    set({
      preferred_categories: allSelected ? [] : [...CATEGORIES],
    });

  const applyRecommended = () =>
    set({
      preferred_categories: CATEGORIES.filter((c) => recommendedSet.has(c)),
    });

  return (
    <div className="grid gap-4">
      {/* Control & coverage bar */}
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-1 font-mono text-xs font-semibold tabular-nums",
                selectedCount === 0
                  ? "bg-danger/10 text-danger"
                  : "bg-accent-soft text-accent-ink",
              )}
            >
              {selectedCount} / {CATEGORIES.length} selected
            </span>
            <p className="text-xs text-fg-muted">
              {selectedCount === 0
                ? "Pick at least one category to continue"
                : allSelected
                  ? "Every category is active in your portal"
                  : "Only selected categories appear in your portal"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {recommendedList.length > 0 && recommendedList.length < CATEGORIES.length && !isRecommendedSelected && (
              <button
                type="button"
                onClick={applyRecommended}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-accent/30 bg-accent-soft/55 px-3 text-xs font-medium text-accent-ink transition-colors hover:bg-accent-soft active:scale-[0.99]"
              >
                <Compass size={13} weight="duotone" aria-hidden="true" />
                <span>Recommended ({recommendedList.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleAll}
              aria-pressed={allSelected}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors active:scale-[0.99]",
                allSelected
                  ? "border-accent bg-accent text-accent-fg shadow-xs"
                  : "border-border-strong bg-surface-2/80 text-fg hover:border-accent/50 hover:bg-accent-soft/45 hover:text-accent-ink",
              )}
            >
              <Checks size={14} weight="bold" aria-hidden="true" />
              <span>{allSelected ? "All selected" : "Select all"}</span>
            </button>
            {selectedCount > 0 && (
              <button
                type="button"
                onClick={() => set({ preferred_categories: [] })}
                className="inline-flex h-8 items-center rounded-xl px-2.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* 8-segment visual selection bar */}
        <div
          aria-hidden="true"
          className="mt-3.5 grid grid-cols-8 gap-1"
        >
          {CATEGORIES.map((c, idx) => (
            <span
              key={c}
              className={cn(
                "h-1.5 rounded-full transition-colors duration-200",
                idx < selectedCount ? "bg-accent" : "bg-surface-2",
              )}
            />
          ))}
        </div>
      </div>

      {/* Category cards grid */}
      <div className="grid gap-3 sm:grid-cols-2">
        {CATEGORIES.map((c) => {
          const on = draft.preferred_categories.includes(c);
          const isRec = recommendedSet.has(c);
          return (
            <button
              key={c}
              type="button"
              onClick={() => toggle(c)}
              aria-pressed={on}
              className={cn(
                "group relative flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 active:scale-[0.99]",
                on
                  ? "border-accent bg-gradient-to-br from-accent-soft/65 via-accent-soft/30 to-surface shadow-[0_10px_24px_-18px_color-mix(in_oklab,var(--accent)_65%,transparent)]"
                  : "border-border bg-surface hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-[var(--shadow)]",
              )}
            >
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl transition-colors",
                  on
                    ? "bg-accent text-accent-fg shadow-xs"
                    : "bg-surface-2 text-fg-muted group-hover:bg-accent-soft/75 group-hover:text-accent-ink",
                )}
              >
                <CategoryIcon category={c} className="size-[19px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[14.5px] font-semibold tracking-tight text-fg">
                    {CATEGORY_META[c].label}
                  </span>
                  {isRec && (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide max-lg:text-xs",
                        on
                          ? "bg-surface/85 text-accent-ink ring-1 ring-accent/25"
                          : "bg-accent-soft/70 text-accent-ink",
                      )}
                    >
                      Recommended
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-fg-muted">
                  {CATEGORY_META[c].blurb}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition-all duration-200",
                  on
                    ? "border-accent bg-accent text-accent-fg scale-105"
                    : "border-border-strong bg-surface group-hover:border-accent/55",
                )}
              >
                {on && <Check size={11} weight="bold" />}
              </span>
            </button>
          );
        })}
      </div>

      {selectedCount === 0 && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/8 px-3.5 py-2.5 text-xs font-medium text-danger"
        >
          <WarningCircle size={15} weight="fill" className="shrink-0" aria-hidden="true" />
          <span>Select at least one category (or click Recommended / Select all above) to enable your portal.</span>
        </div>
      )}
    </div>
  );
}

export function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/25",
        checked ? "bg-accent" : "bg-border-strong",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "block size-5 rounded-full bg-white shadow-sm transition-transform duration-300 ease-out-expo",
          checked ? "translate-x-5" : "translate-x-0",
        )}
      />
    </button>
  );
}

export async function saveProfile(draft: ProfileDraft) {
  const res = await fetch("/api/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...draft,
      headline: draft.headline || null,
      current_level: draft.current_level || null,
      education: draft.education || null,
      goals: draft.goals || null,
      location: draft.location || null,
      country: draft.country || null,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Could not save profile");
  return json as { matches: number; notified: number };
}
