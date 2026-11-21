"use client";

// Profile editor, laid out to use the full dashboard width:
// - left (lg+): a pinned card with profile strength (what's still missing) and a
//   section menu that tracks where you are and jumps to each section;
// - right: section cards with icons; compact ones pair up on wide screens.
// A save bar stays pinned to the bottom of the content column.

import { Bell, Camera, CheckCircle, Circle, FileText, ListChecks, Sparkle, SquaresFour, UserCircle } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AboutSection,
  CategoriesSection,
  SkillsSection,
  Switch,
  draftFromProfile,
  mergeAnalysis,
  saveProfile,
  type ProfileDraft,
} from "@/components/onboarding/profile-sections";
import { ResumeUploader } from "@/components/onboarding/resume-uploader";
import { AvatarPicker } from "@/components/avatar-picker";
import { Button } from "@/components/ui/button";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";

const SECTIONS: { id: string; label: string; icon: Icon }[] = [
  { id: "picture", label: "Picture", icon: Camera },
  { id: "resume", label: "Resume", icon: FileText },
  { id: "about", label: "About you", icon: UserCircle },
  { id: "skills", label: "Skills & goals", icon: ListChecks },
  { id: "categories", label: "Categories", icon: SquaresFour },
  { id: "notifications", label: "Notifications", icon: Bell },
];

function strength(draft: ProfileDraft, profile: Profile) {
  const checks = [
    { label: "Add your name", done: !!draft.full_name.trim() },
    // Resumes are read in memory (no stored file), so an AI analysis also counts.
    { label: "Upload a resume", done: !!profile.resume_path || !!profile.ai_profile },
    { label: "Set your current level", done: !!draft.current_level.trim() },
    { label: "Add your education", done: !!draft.education.trim() },
    { label: "Add your city", done: !!draft.location.trim() },
    { label: "List at least 3 skills", done: draft.skills.length >= 3 },
    { label: "Add an interest", done: draft.interests.length >= 1 },
    { label: "Write your goals", done: !!draft.goals.trim() },
    { label: "Follow a category", done: draft.preferred_categories.length >= 1 },
  ];
  const done = checks.filter((c) => c.done).length;
  return { pct: Math.round((done / checks.length) * 100), missing: checks.filter((c) => !c.done) };
}

export function ProfileEditor({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile));
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [active, setActive] = useState(SECTIONS[0].id);
  const set = (patch: Partial<ProfileDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
  };
  const { pct, missing } = strength(draft, profile);

  // Highlight the section currently in view.
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const jump = (id: string) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const save = async () => {
    setSaving(true);
    try {
      const r = await saveProfile(draft);
      toast.success(`Saved. ${r.matches} matches recalculated.`);
      setDirty(false);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[272px_minmax(0,1fr)]">
      {/* Left rail */}
      <aside className="hidden lg:block">
        <div className="sticky top-[92px] grid gap-4">
          <div className="rounded-[22px] bg-surface p-5 shadow-[var(--shadow)] ring-1 ring-border">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-semibold tracking-tight">Profile strength</p>
              <p className="font-mono text-sm tabular-nums text-accent-ink">{pct}%</p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-accent/70 to-accent"
                initial={false}
                animate={{ width: `${pct}%` }}
                transition={{ type: "spring", stiffness: 120, damping: 22 }}
              />
            </div>
            {missing.length ? (
              <ul className="mt-4 grid gap-2">
                {missing.slice(0, 4).map((m) => (
                  <li key={m.label} className="flex items-center gap-2 text-[13px] text-fg-muted">
                    <Circle size={14} className="shrink-0 text-fg-subtle" /> {m.label}
                  </li>
                ))}
                {missing.length > 4 && <li className="text-xs text-fg-subtle">+{missing.length - 4} more</li>}
              </ul>
            ) : (
              <p className="mt-4 flex items-center gap-2 text-[13px] text-accent-ink">
                <CheckCircle size={15} weight="fill" /> Complete. Your matches are as sharp as they get.
              </p>
            )}
          </div>

          <nav aria-label="Profile sections" className="rounded-[22px] bg-surface p-2 shadow-[var(--shadow)] ring-1 ring-border">
            {SECTIONS.map((s) => {
              const on = active === s.id;
              const I = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => jump(s.id)}
                  className={cn(
                    "relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm transition-colors",
                    on ? "text-fg" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId="profile-nav"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-surface-2 ring-1 ring-border"
                    />
                  )}
                  <I size={17} className="relative" />
                  <span className="relative">{s.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Sections */}
      <div className="grid min-w-0 gap-5">
        <div className="rounded-[22px] bg-surface p-4 shadow-[var(--shadow)] ring-1 ring-border lg:hidden">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold tracking-tight">Profile strength</p>
            <p className="font-mono text-sm tabular-nums text-accent-ink">{pct}%</p>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-gradient-to-r from-accent/70 to-accent transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
          {missing[0] && <p className="mt-2.5 text-xs text-fg-muted">Next: {missing[0].label.toLowerCase()}</p>}
        </div>
        <div className="grid gap-5 2xl:grid-cols-2">
          <Section id="picture" icon={Camera} title="Profile picture" sub="Choose an avatar or upload your own photo. Changes save instantly.">
            <AvatarPicker userId={profile.id} avatarUrl={profile.avatar_url} preset={profile.avatar_preset} />
          </Section>
          <Section id="resume" icon={FileText} title="Resume" sub="Upload a new version to refresh your skills. Fields you typed are kept.">
            {profile.resume_path && (
              <p className="mb-4 flex items-center gap-2 text-sm text-fg-muted">
                <FileText size={16} /> Current file: <span className="truncate font-mono text-xs">{profile.resume_path.split("/").pop()}</span>
              </p>
            )}
            <ResumeUploader
              goals={draft.goals}
              onAnalyzed={(a) => {
                set({});
                setDraft((d) => mergeAnalysis(d, a));
                toast.success("Resume analyzed. Review and save.");
              }}
            />
            {profile.ai_profile?.summary && (
              <div className="mt-4 rounded-2xl bg-accent-soft/40 p-4 text-[13px] leading-relaxed">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-accent-ink">
                  <Sparkle size={12} weight="fill" /> Last AI summary
                </p>
                {profile.ai_profile.summary}
              </div>
            )}
          </Section>
        </div>

        <Section id="about" icon={UserCircle} title="About you" sub="Your level, education and where you are. Used to rank and localise listings.">
          <AboutSection draft={draft} set={set} />
        </Section>

        <Section id="skills" icon={ListChecks} title="Skills, interests and goals" sub="The biggest factor in your match scores.">
          <SkillsSection draft={draft} set={set} />
        </Section>

        <div className="grid gap-5 2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Section id="categories" icon={SquaresFour} title="Categories you follow" sub="Followed categories get a boost in your feed.">
            <CategoriesSection draft={draft} set={set} />
          </Section>
          <Section id="notifications" icon={Bell} title="Notifications">
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">Email me about new strong matches</span>
                <span className="text-xs text-fg-muted">Email delivery is coming soon. We will use this setting when it launches.</span>
              </span>
              <Switch checked={draft.email_notifications} onChange={(v) => set({ email_notifications: v })} />
            </label>
          </Section>
        </div>

        <div className="sticky bottom-3 z-20 flex items-center justify-between gap-4 rounded-[20px] bg-surface/90 px-5 py-3 shadow-[0_18px_40px_-18px_oklch(0.2_0.02_260/0.35)] ring-1 ring-border backdrop-blur-xl">
          <p className="flex items-center gap-2 text-sm text-fg-muted">
            <span className={cn("size-2 rounded-full", dirty ? "bg-warn" : "bg-accent")} />
            {dirty ? "You have unsaved changes" : "All changes saved"}
          </p>
          <Button onClick={save} loading={saving} disabled={!dirty}>
            Save and rematch
          </Button>
        </div>
      </div>
    </div>
  );
}

function Section({ id, icon: I, title, sub, children }: { id: string; icon: Icon; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-[22px] bg-surface p-5 shadow-[var(--shadow)] ring-1 ring-border md:p-7">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
          <I size={18} />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight">{title}</h2>
          {sub && <p className="mt-0.5 text-[13px] text-fg-muted">{sub}</p>}
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}
