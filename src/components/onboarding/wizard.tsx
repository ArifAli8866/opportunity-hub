"use client";

import { ArrowLeft, ArrowRight, FilePdf, PencilSimpleLine, Sparkle } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AvatarPicker } from "@/components/avatar-picker";
import { Button } from "@/components/ui/button";
import type { Profile, ResumeAnalysis } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  AboutSection,
  CategoriesSection,
  SkillsSection,
  draftFromProfile,
  mergeAnalysis,
  saveProfile,
  type ProfileDraft,
} from "./profile-sections";
import { ResumeUploader } from "./resume-uploader";

type Step = "method" | "upload" | "about" | "skills" | "categories";
const FLOW: Step[] = ["method", "about", "skills", "categories"];

const TITLES: Record<Step, { title: string; sub: string }> = {
  method: { title: "How do you want to set up your profile?", sub: "Your profile decides what we show you. You can change it anytime." },
  upload: { title: "Upload your resume", sub: "Gemini reads it and fills in your profile. You review everything next." },
  about: { title: "About you", sub: "Check what we filled in and add anything missing." },
  skills: { title: "Skills, interests and goals", sub: "This is the main signal we use to rank opportunities." },
  categories: { title: "What should we look for?", sub: "Pick the tabs you care about. They rank higher in your feed." },
};

export function OnboardingWizard({ profile }: { profile: Profile | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("method");
  const [dir, setDir] = useState(1);
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile));
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(profile?.ai_profile ?? null);
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<ProfileDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const go = (s: Step, d = 1) => {
    setDir(d);
    setStep(s);
  };

  const idx = step === "upload" ? 0 : FLOW.indexOf(step);
  const next = () => {
    if (step === "about" && !draft.full_name.trim()) return toast.error("Add your name to continue.");
    if (step === "skills" && draft.skills.length + draft.interests.length === 0)
      return toast.error("Add at least one skill or interest so we can match you.");
    go(FLOW[idx + 1]!);
  };
  const back = () => go(step === "upload" ? "method" : FLOW[idx - 1]!, -1);

  const finish = async () => {
    if (!draft.preferred_categories.length) return toast.error("Pick at least one category.");
    setSaving(true);
    try {
      const r = await saveProfile(draft);
      toast.success(r.matches ? `Found ${r.matches} matches for you` : "Profile saved");
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl">
      {/* Progress */}
      <div className="mb-10 flex items-center gap-1.5">
        {FLOW.map((s, i) => (
          <div key={s} className="h-1 flex-1 overflow-hidden rounded-full bg-border">
            <motion.div
              className="h-full bg-accent"
              initial={false}
              animate={{ width: i <= idx ? "100%" : "0%" }}
              transition={{ type: "spring", stiffness: 120, damping: 22 }}
            />
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait" custom={dir}>
        <motion.div
          key={step}
          custom={dir}
          initial={{ opacity: 0, x: dir * 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -24 }}
          transition={{ type: "spring", stiffness: 200, damping: 26 }}
        >
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{TITLES[step].title}</h1>
          <p className="mt-2 text-sm text-fg-muted">{TITLES[step].sub}</p>

          <div className="mt-8">
            {step === "method" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <MethodCard
                  icon={<FilePdf size={22} weight="duotone" />}
                  title="Upload my resume"
                  body="PDF or Word (.pdf, .doc, .docx). We extract skills, education and experience for you."
                  badge="Fastest"
                  onClick={() => go("upload")}
                />
                <MethodCard
                  icon={<PencilSimpleLine size={22} weight="duotone" />}
                  title="Fill it in myself"
                  body="Tell us your level, goals and skills in a few short steps."
                  onClick={() => go("about")}
                />
              </div>
            )}

            {step === "upload" && (
              <div className="grid gap-6">
                <ResumeUploader
                  goals={draft.goals}
                  onAnalyzed={(a) => {
                    setAnalysis(a);
                    setDraft((d) => mergeAnalysis(d, a));
                    toast.success("Resume read. Review your details.");
                    setTimeout(() => go("about"), 700);
                  }}
                />
                <button type="button" onClick={() => go("about")} className="justify-self-center text-sm text-fg-muted hover:text-fg">
                  Skip and enter details manually
                </button>
              </div>
            )}

            {step !== "method" && step !== "upload" && analysis && analysis.headline !== "Not a resume" && step === "about" && (
              <AnalysisCard analysis={analysis} />
            )}

            {step === "about" && profile && (
              <div className="mb-6 grid gap-2">
                <span className="text-[13px] font-medium">Profile picture</span>
                <AvatarPicker userId={profile.id} avatarUrl={profile.avatar_url} preset={profile.avatar_preset} />
              </div>
            )}
            {step === "about" && <AboutSection draft={draft} set={set} />}
            {step === "skills" && <SkillsSection draft={draft} set={set} />}
            {step === "categories" && <CategoriesSection draft={draft} set={set} />}
          </div>
        </motion.div>
      </AnimatePresence>

      {step !== "method" && (
        <div className="mt-10 flex items-center justify-between border-t border-border pt-6">
          <Button variant="ghost" onClick={back}>
            <ArrowLeft size={15} /> Back
          </Button>
          {step === "categories" ? (
            <Button onClick={finish} loading={saving} size="lg" className="h-11">
              {saving ? "Finding your matches…" : "Finish and see matches"}
            </Button>
          ) : step !== "upload" ? (
            <Button onClick={next}>
              Continue <ArrowRight size={15} />
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function MethodCard({
  icon,
  title,
  body,
  badge,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  badge?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-start gap-4 rounded-[1.75rem] border border-border bg-surface p-6 text-left transition-[border-color,transform] duration-300 ease-out-expo hover:-translate-y-0.5 hover:border-accent/60 active:scale-[0.99]"
    >
      <div className="flex w-full items-start justify-between">
        <span className="grid size-12 place-items-center rounded-2xl bg-surface-2 text-fg transition-colors group-hover:bg-accent-soft group-hover:text-accent-ink">
          {icon}
        </span>
        {badge && <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-ink">{badge}</span>}
      </div>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-fg-muted">{body}</p>
      </div>
    </button>
  );
}

function AnalysisCard({ analysis }: { analysis: ResumeAnalysis }) {
  return (
    <div className="mb-8 rounded-[1.5rem] border border-accent/30 bg-accent-soft/40 p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
        <Sparkle size={15} weight="fill" /> What Gemini found
      </p>
      {analysis.summary && <p className="mt-2 text-sm leading-relaxed">{analysis.summary}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <List title="Strengths" items={analysis.strengths} />
        <List title="Worth building" items={analysis.gaps} />
      </div>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-fg-subtle">{title}</p>
      <ul className="mt-1.5 grid gap-1">
        {items.map((s) => (
          <li key={s} className={cn("text-[13px] leading-relaxed text-fg-muted")}>
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}
