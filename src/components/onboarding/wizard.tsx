"use client";

import { ArrowLeft, ArrowRight, CheckCircle, FilePdf, PencilSimpleLine, Sparkle, WarningCircle } from "@phosphor-icons/react";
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

const STEP_LABELS: Record<Step, string> = {
  method: "Get started",
  upload: "Upload resume",
  about: "About you",
  skills: "Skills & goals",
  categories: "Categories",
};

const TITLES: Record<Step, { title: string; sub: string }> = {
  method: { title: "How do you want to set up your profile?", sub: "Your profile decides what we show you. You can change it anytime." },
  upload: { title: "Upload your resume", sub: "Gemini reads the extracted text once and prefills your profile. You review everything before saving." },
  about: { title: "About you", sub: "Check what we filled in and add anything missing." },
  skills: { title: "Skills, interests and goals", sub: "This is the main signal we use to rank opportunities." },
  categories: { title: "What should we show in your portal?", sub: "Only the categories you select will be visible and accessible in your portal. You can change this anytime in Profile." },
};

export function OnboardingWizard({ profile }: { profile: Profile | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("method");
  const [dir, setDir] = useState(1);
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile));
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(profile?.ai_profile ?? null);
  const [uploadAnalyzed, setUploadAnalyzed] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<ProfileDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setStepError(null);
  };
  const go = (s: Step, d = 1) => {
    setStepError(null);
    setDir(d);
    setStep(s);
  };

  const idx = step === "upload" ? 0 : FLOW.indexOf(step);
  const stepNumber = idx + 1;
  const totalSteps = FLOW.length;

  const next = () => {
    if (step === "about" && !draft.full_name.trim()) {
      const msg = "Add your full name to continue.";
      setStepError(msg);
      toast.error(msg);
      return;
    }
    if (step === "skills" && draft.skills.length + draft.interests.length === 0) {
      const msg = "Add at least one skill or interest so we can match you.";
      setStepError(msg);
      toast.error(msg);
      return;
    }
    go(FLOW[idx + 1]!);
  };
  const back = () => go(step === "upload" ? "method" : FLOW[idx - 1]!, -1);

  const finish = async () => {
    if (!draft.preferred_categories.length) {
      const msg = "Pick at least one category to follow.";
      setStepError(msg);
      toast.error(msg);
      return;
    }
    setSaving(true);
    setStepError(null);
    let done = false;
    try {
      const r = await saveProfile(draft);
      done = true;
      toast.success(r.matches ? `Found ${r.matches} matches for you` : "Profile saved");
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      const msg = (e as Error).message || "Could not save your profile. Please try again.";
      setStepError(msg);
      toast.error(msg);
    } finally {
      if (!done) setSaving(false);
    }
  };

  const isNotResume = analysis?.headline === "Not a resume";

  return (
    <div className="mx-auto w-full max-w-2xl">
      {/* Progress label + bar */}
      <div className="mb-8">
        <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
          <p className="font-medium text-fg">
            Step {stepNumber} of {totalSteps} — <span className="text-fg-muted">{STEP_LABELS[step]}</span>
          </p>
          <span className="font-mono tabular-nums text-fg-subtle">
            {Math.round((stepNumber / totalSteps) * 100)}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Onboarding progress"
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuenow={stepNumber}
          aria-valuetext={`Step ${stepNumber} of ${totalSteps}: ${STEP_LABELS[step]}`}
          className="flex items-center gap-1.5"
        >
          {FLOW.map((s, i) => (
            <div key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
              <motion.div
                className="h-full bg-accent"
                initial={false}
                animate={{ width: i <= idx ? "100%" : "0%" }}
                transition={{ type: "spring", stiffness: 120, damping: 22 }}
              />
            </div>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait" custom={dir}>
        <motion.div
          key={step}
          custom={dir}
          initial={{ opacity: 0, x: dir * 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -20 }}
          transition={{ type: "spring", stiffness: 220, damping: 28 }}
        >
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{TITLES[step].title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">{TITLES[step].sub}</p>

          <div className="mt-7">
            {step === "method" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <MethodCard
                  icon={<FilePdf size={22} weight="duotone" />}
                  title="Upload my resume"
                  body="PDF or Word (.pdf, .doc, .docx) up to 10 MB. We extract skills, education and experience for you."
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
              <div className="grid gap-5">
                <ResumeUploader
                  goals={draft.goals}
                  onAnalyzed={(a) => {
                    setAnalysis(a);
                    setUploadAnalyzed(true);
                    if (a.headline !== "Not a resume") {
                      setDraft((d) => mergeAnalysis(d, a));
                      toast.success("Resume analyzed. Review the summary below and continue when ready.");
                    } else {
                      toast.error("This file didn't look like a resume. You can upload another file or enter details manually.");
                    }
                  }}
                />

                {uploadAnalyzed && analysis && (
                  <div
                    role="status"
                    className={cn(
                      "rounded-[1.5rem] border p-5",
                      isNotResume
                        ? "border-warn/40 bg-warn/10"
                        : "border-accent/35 bg-accent-soft/45",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl",
                          isNotResume ? "bg-warn/20 text-fg" : "bg-accent text-accent-fg",
                        )}
                      >
                        {isNotResume ? <WarningCircle size={18} weight="fill" /> : <CheckCircle size={18} weight="fill" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">
                          {isNotResume ? "This file doesn't look like a resume" : "Resume analyzed and ready to review"}
                        </p>
                        {isNotResume ? (
                          <p className="mt-1 text-sm leading-relaxed text-fg-muted">
                            Try uploading a different PDF or Word resume above, or continue and enter your details manually.
                          </p>
                        ) : (
                          <>
                            <p className="mt-1 text-sm leading-relaxed text-fg-muted">
                              We prefilled your profile with{" "}
                              <span className="font-medium text-fg">{analysis.skills?.length ?? 0} skills</span>
                              {analysis.interests?.length ? (
                                <>
                                  {" "}and <span className="font-medium text-fg">{analysis.interests.length} interests</span>
                                </>
                              ) : null}
                              . You can review and edit every field in the next steps.
                            </p>
                            {analysis.summary && (
                              <p className="mt-2.5 text-[13px] leading-relaxed text-fg-muted">{analysis.summary}</p>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {!uploadAnalyzed && (
                  <button
                    type="button"
                    onClick={() => go("about")}
                    className="min-h-[40px] justify-self-center rounded-xl px-3 text-sm font-medium text-fg-muted transition-colors hover:text-fg"
                  >
                    Skip and enter details manually
                  </button>
                )}
              </div>
            )}

            {step === "about" && analysis && analysis.headline !== "Not a resume" && (
              <AnalysisCard analysis={analysis} />
            )}

            {step === "about" && profile && (
              <div className="mb-6 grid gap-2">
                <span className="text-[13px] font-medium">Profile picture</span>
                <AvatarPicker userId={profile.id} avatarUrl={profile.avatar_url} preset={profile.avatar_preset} />
              </div>
            )}
            {step === "about" && <AboutSection draft={draft} set={set} resetCategoriesOnTypeChange />}
            {step === "skills" && <SkillsSection draft={draft} set={set} />}
            {step === "categories" && <CategoriesSection draft={draft} set={set} />}

            {stepError && (
              <p role="alert" className="mt-5 rounded-xl border border-danger/30 bg-danger/8 px-3.5 py-2.5 text-[13px] text-danger">
                {stepError}
              </p>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {step !== "method" && (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
          <Button variant="ghost" onClick={back} disabled={saving}>
            <ArrowLeft size={15} /> Back
          </Button>
          {step === "categories" ? (
            <Button onClick={finish} loading={saving} size="lg" className="h-11">
              {saving ? "Finding your matches…" : "Finish and see matches"}
            </Button>
          ) : step === "upload" ? (
            uploadAnalyzed ? (
              <Button onClick={() => go("about")} size="md">
                {isNotResume ? "Enter details manually" : "Continue to About you"} <ArrowRight size={15} />
              </Button>
            ) : null
          ) : (
            <Button onClick={next}>
              Continue <ArrowRight size={15} />
            </Button>
          )}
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
