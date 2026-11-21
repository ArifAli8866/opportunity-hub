"use client";

import { FileText, Sparkle } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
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

export function ProfileEditor({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile));
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const set = (patch: Partial<ProfileDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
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
    <div className="grid gap-6">
      <Section title="Profile picture" sub="Choose an avatar or upload your own photo. Changes save instantly.">
        <AvatarPicker userId={profile.id} avatarUrl={profile.avatar_url} preset={profile.avatar_preset} />
      </Section>
      <Section title="Resume" sub="Upload a new version to refresh your skills. Existing fields you typed are kept.">
        {profile.resume_path && (
          <p className="mb-4 flex items-center gap-2 text-sm text-fg-muted">
            <FileText size={16} /> Current file: <span className="font-mono text-xs">{profile.resume_path.split("/").pop()}</span>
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
      <Section title="About you">
        <AboutSection draft={draft} set={set} />
      </Section>
      <Section title="Skills, interests and goals">
        <SkillsSection draft={draft} set={set} />
      </Section>
      <Section title="Categories you follow">
        <CategoriesSection draft={draft} set={set} />
      </Section>
      <Section title="Notifications">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span>
            <span className="block text-sm font-medium">Email me about new strong matches</span>
            <span className="text-xs text-fg-muted">Email delivery is coming soon. We will use this setting when it launches.</span>
          </span>
          <Switch checked={draft.email_notifications} onChange={(v) => set({ email_notifications: v })} />
        </label>
      </Section>

      <div className="sticky bottom-4 z-20 flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface/90 px-5 py-3 shadow-soft backdrop-blur-xl">
        <p className="text-sm text-fg-muted">{dirty ? "You have unsaved changes" : "All changes saved"}</p>
        <Button onClick={save} loading={saving} disabled={!dirty}>
          Save and rematch
        </Button>
      </div>
    </div>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[1.75rem] border border-border bg-surface p-6 md:p-8">
      <h2 className="font-semibold tracking-tight">{title}</h2>
      {sub && <p className="mt-1 text-[13px] text-fg-muted">{sub}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}
