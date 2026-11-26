"use client";

import { Check } from "@phosphor-icons/react";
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

/** Merge an AI resume analysis into a draft without overwriting what the user typed. */
export function mergeAnalysis(d: ProfileDraft, a: ResumeAnalysis): ProfileDraft {
  const pick = (cur: string, next: string) => (cur.trim() ? cur : next ?? "");
  const union = (x: string[], y: string[]) => [...new Map([...x, ...y].map((s) => [s.toLowerCase(), s])).values()];
  return {
    ...d,
    full_name: pick(d.full_name, a.full_name),
    user_type: a.user_type ?? d.user_type,
    headline: pick(d.headline, a.headline),
    current_level: pick(d.current_level, a.current_level),
    education: pick(d.education, a.education),
    location: pick(d.location, a.location),
    country: pick(d.country, a.country),
    skills: union(d.skills, a.skills ?? []),
    interests: union(d.interests, a.interests ?? []),
    experience: a.experience?.length ? a.experience : d.experience,
    preferred_categories: a.suggested_categories?.length
      ? [...new Set([...a.suggested_categories])].filter((c) => CATEGORIES.includes(c))
      : d.preferred_categories,
  };
}

type SectionProps = { draft: ProfileDraft; set: (patch: Partial<ProfileDraft>) => void };

export function AboutSection({
  draft,
  set,
  resetCategoriesOnTypeChange = false,
}: SectionProps & { resetCategoriesOnTypeChange?: boolean }) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <span className="text-[13px] font-medium">I am a</span>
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
                "rounded-2xl border p-4 text-left transition-colors",
                draft.user_type === t ? "border-accent bg-accent-soft/60" : "border-border bg-surface hover:border-border-strong",
              )}
            >
              <p className="font-medium capitalize">{t}</p>
              <p className="mt-0.5 text-xs text-fg-muted">
                {t === "student" ? "Internships, scholarships, contests" : "Jobs, research, upskilling"}
              </p>
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="full_name">
          <Input id="full_name" value={draft.full_name} onChange={(e) => set({ full_name: e.target.value })} />
        </Field>
        <Field label="Current level" htmlFor="current_level" hint={draft.user_type === "student" ? "e.g. 3rd year BS Computer Science" : "e.g. Backend engineer, 3 years"}>
          <Input id="current_level" value={draft.current_level} onChange={(e) => set({ current_level: e.target.value })} />
        </Field>
        <Field label="Education" htmlFor="education" className="sm:col-span-2">
          <Input id="education" value={draft.education} placeholder="University, degree, expected graduation" onChange={(e) => set({ education: e.target.value })} />
        </Field>
        <Field label="City" htmlFor="location">
          <Input id="location" value={draft.location} placeholder="Lahore" onChange={(e) => set({ location: e.target.value })} />
        </Field>
        <Field label="Country" htmlFor="country">
          <Input id="country" value={draft.country} placeholder="Pakistan" onChange={(e) => set({ country: e.target.value })} />
        </Field>
      </div>
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4">
        <span>
          <span className="block text-sm font-medium">Open to remote and online opportunities</span>
          <span className="text-xs text-fg-muted">Remote roles and online events will rank higher.</span>
        </span>
        <Switch checked={draft.open_to_remote} onChange={(v) => set({ open_to_remote: v })} />
      </label>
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
        <Textarea
          id="goals"
          value={draft.goals}
          placeholder="Land a summer ML internship and get into a funded master's program in Europe."
          onChange={(e) => set({ goals: e.target.value })}
        />
      </Field>
    </div>
  );
}

export function CategoriesSection({ draft, set }: SectionProps) {
  const selectedCount = draft.preferred_categories.length;
  const allSelected = CATEGORIES.every((c) => draft.preferred_categories.includes(c));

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

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-bg-subtle/70 px-3.5 py-2.5">
        <p className="text-xs font-medium text-fg-muted">
          <span className="font-mono tabular-nums text-fg">{selectedCount}</span> of{" "}
          <span className="font-mono tabular-nums text-fg">{CATEGORIES.length}</span> selected
          <span className="hidden sm:inline"> · Only selected categories appear in your portal</span>
        </p>
        <div className="flex items-center gap-2">
          {selectedCount > 0 && !allSelected && (
            <button
              type="button"
              onClick={() => set({ preferred_categories: [] })}
              className="inline-flex h-8 items-center rounded-xl px-2.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={toggleAll}
            aria-pressed={allSelected}
            className={cn(
              "inline-flex h-8 items-center gap-2 rounded-xl border px-3 text-xs font-medium transition-colors active:scale-[0.99]",
              allSelected
                ? "border-accent bg-accent-soft text-accent-ink"
                : "border-border bg-surface text-fg hover:border-border-strong",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid size-4 shrink-0 place-items-center rounded-full border",
                allSelected ? "border-accent bg-accent text-accent-fg" : "border-border-strong",
              )}
            >
              {allSelected && <Check size={9} weight="bold" />}
            </span>
            <span>{allSelected ? "All selected" : "Select all"}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {CATEGORIES.map((c) => {
          const on = draft.preferred_categories.includes(c);
          return (
            <button
              key={c}
              type="button"
              onClick={() => toggle(c)}
              aria-pressed={on}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors active:scale-[0.99]",
                on ? "border-accent bg-accent-soft/50" : "border-border bg-surface hover:border-border-strong",
              )}
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", on ? "bg-accent text-accent-fg" : "bg-surface-2 text-fg-muted")}>
                <CategoryIcon category={c} className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{CATEGORY_META[c].label}</span>
                <span className="block text-xs leading-relaxed text-fg-muted">{CATEGORY_META[c].blurb}</span>
              </span>
              <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border", on ? "border-accent bg-accent text-accent-fg" : "border-border-strong")}>
                {on && <Check size={11} weight="bold" />}
              </span>
            </button>
          );
        })}
      </div>

      {selectedCount === 0 && (
        <p className="text-xs text-danger">Select at least one category to make it accessible in your portal.</p>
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
