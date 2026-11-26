"use client";

import {
  ArrowLeft,
  ArrowRight,
  ArrowsClockwise,
  Check,
  Clock,
  FileArrowUp,
  PencilSimpleLine,
  ShieldCheck,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AvatarPicker } from "@/components/avatar-picker";
import { Button } from "@/components/ui/button";
import { isNotResumeAnalysis, NOT_A_RESUME_HEADLINE, type Profile, type ResumeAnalysis } from "@/lib/types";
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
import { ResumeAnalysisSummary } from "./resume-analysis-card";
import { ResumeUploader } from "./resume-uploader";

type Step = "method" | "upload" | "about" | "skills" | "categories";
const FLOW: Step[] = ["method", "about", "skills", "categories"];

const STEP_LABELS: Record<Step, string> = {
  method: "Get started",
  upload: "Upload CV",
  about: "About you",
  skills: "Skills & goals",
  categories: "Categories",
};

const TITLES: Record<Step, { title: string; sub: string }> = {
  method: {
    title: "How would you like to set up your profile?",
    sub: "Choose the quickest way to tell Wayfind about your background. You can review and edit every field before saving.",
  },
  upload: {
    title: "Upload your resume",
    sub: "Upload your CV to extract your skills, interests, goal, education, and experience. You can edit everything next.",
  },
  about: {
    title: "About you",
    sub: "Check what we filled in and add anything missing.",
  },
  skills: {
    title: "Skills, interests and goals",
    sub: "This is the main signal we use to rank opportunities.",
  },
  categories: {
    title: "What should we show in your portal?",
    sub: "Only the categories you select will be visible and accessible in your portal. You can change this anytime in Profile.",
  },
};

export function OnboardingWizard({ profile }: { profile: Profile | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("method");
  const [dir, setDir] = useState(1);
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile));
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(profile?.ai_profile ?? null);
  const [uploadAnalyzed, setUploadAnalyzed] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [analyzingUpload, setAnalyzingUpload] = useState(false);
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
  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0] || "";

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

  const isNotResume = isNotResumeAnalysis(analysis);

  return (
    <div className="mx-auto w-full max-w-[820px]">
      {/* Labeled 4-step HCI Stepper (Visibility of System Status) */}
      <div className="mb-8 rounded-2xl border border-border bg-surface/90 px-4 py-3.5 shadow-xs sm:mb-10 sm:px-5 sm:py-4">
        <div className="mb-3 flex items-center justify-between gap-2 text-xs sm:hidden">
          <p className="font-semibold text-fg">
            Step {stepNumber} of {totalSteps} · <span className="font-medium text-fg-muted">{STEP_LABELS[step]}</span>
          </p>
          <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-accent-ink">
            {Math.round((stepNumber / totalSteps) * 100)}%
          </span>
        </div>

        {/* Desktop named steps (completed steps are clickable to jump back) */}
        <ol className="mb-3 hidden grid-cols-4 gap-2 sm:grid" aria-label="Onboarding steps">
          {FLOW.map((s, i) => {
            const label = s === "method" && step === "upload" ? "Upload CV" : STEP_LABELS[s];
            const completed = i < idx;
            const current = i === idx;
            return (
              <li
                key={s}
                aria-current={current ? "step" : undefined}
                className="flex items-center gap-2.5"
              >
                {completed ? (
                  <button
                    type="button"
                    disabled={saving || analyzingUpload}
                    onClick={() => go(s, -1)}
                    className="group flex min-w-0 items-center gap-2.5 rounded-lg text-left transition-colors hover:text-fg"
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent font-mono text-[11px] font-semibold text-accent-fg transition-transform group-hover:scale-105">
                      <Check size={12} weight="bold" aria-hidden="true" />
                    </span>
                    <span className="truncate text-[13px] font-medium text-fg-muted underline-offset-4 group-hover:text-fg group-hover:underline">
                      {label}
                    </span>
                  </button>
                ) : (
                  <>
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-semibold transition-colors",
                        current
                          ? "bg-accent-soft text-accent-ink ring-2 ring-accent/45"
                          : "bg-surface-2 text-fg-subtle ring-1 ring-border",
                      )}
                    >
                      {i + 1}
                    </span>
                    <span
                      className={cn(
                        "truncate text-[13px] transition-colors",
                        current ? "font-semibold text-fg" : "text-fg-subtle",
                      )}
                    >
                      {label}
                    </span>
                  </>
                )}
              </li>
            );
          })}
        </ol>

        {/* Animated progress segments */}
        <div
          role="progressbar"
          aria-label="Onboarding progress"
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuenow={stepNumber}
          aria-valuetext={`Step ${stepNumber} of ${totalSteps}: ${STEP_LABELS[step]}`}
          className="flex items-center gap-2"
        >
          {FLOW.map((s, i) => (
            <div key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full rounded-full bg-accent"
                initial={false}
                animate={{ width: i <= idx ? "100%" : "0%" }}
                transition={{ type: "spring", stiffness: 130, damping: 22 }}
              />
            </div>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait" custom={dir}>
        <motion.div
          key={step}
          custom={dir}
          initial={{ opacity: 0, x: dir * 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -18 }}
          transition={{ type: "spring", stiffness: 230, damping: 28 }}
        >
          {/* Step Heading */}
          <div>
            {step === "method" && (
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft/65 px-3 py-1 text-xs font-medium text-accent-ink">
                <Clock size={13} weight="duotone" aria-hidden="true" />
                <span>
                  {firstName ? `Welcome, ${firstName} · ` : ""}Quick 4-step setup · under 2 minutes
                </span>
              </div>
            )}
            <h1 className="text-[26px] font-semibold leading-[1.18] tracking-tight text-fg sm:text-[32px]">
              {TITLES[step].title}
            </h1>
            <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-fg-muted">
              {TITLES[step].sub}
            </p>
          </div>

          <div className="mt-7 sm:mt-8">
            {step === "method" && (
              <div className="grid gap-6">
                <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                  <MethodCard
                    recommended
                    icon={<FileArrowUp size={24} weight="duotone" />}
                    title="Upload my CV"
                    body="Drop a PDF or Word resume and let Wayfind prefill your onboarding fields automatically."
                    badge="Recommended · ~30 sec"
                    points={[
                      "Extracts skills, interests & experience years",
                      "Detects education year, university & location",
                      "Accepts .pdf, .doc & .docx up to 10 MB",
                    ]}
                    cta="Upload my CV"
                    onClick={() => go("upload")}
                  />
                  <MethodCard
                    icon={<PencilSimpleLine size={24} weight="duotone" />}
                    title="Fill it in myself"
                    body="Prefer entering your details directly? Set up your profile step by step with no file needed."
                    badge="~2 min"
                    points={[
                      "No CV or resume file required",
                      "Choose Student or Professional track",
                      "Pick your skills, goal & portal categories",
                    ]}
                    cta="Start manually"
                    onClick={() => go("about")}
                  />
                </div>

                {/* Trust & User Control Reassurance Strip */}
                <div className="grid gap-3 rounded-2xl border border-border bg-surface/85 p-4 shadow-xs sm:grid-cols-3 sm:gap-4 sm:px-5 sm:py-4">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-accent-soft/75 text-accent-ink">
                      <SlidersHorizontal size={16} weight="duotone" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-fg">You stay in control</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                        Review and edit every field before anything is saved.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-accent-soft/75 text-accent-ink">
                      <ShieldCheck size={16} weight="duotone" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-fg">Private by default</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                        Uploaded files are parsed in memory and never stored.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-accent-soft/75 text-accent-ink">
                      <ArrowsClockwise size={16} weight="duotone" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-fg">Editable anytime</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                        Update skills, goals, or portal categories anytime in Profile.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === "upload" && (
              <div className="grid gap-5">
                <ResumeUploader
                  goals={draft.goals}
                  isAnalyzed={uploadAnalyzed}
                  initialFileName={uploadedFileName}
                  resultKind={uploadAnalyzed ? (isNotResume ? "warning" : "success") : null}
                  onAnalyzingChange={(busy) => setAnalyzingUpload(busy)}
                  onAnalyzed={(a, meta) => {
                    setAnalysis(a);
                    setUploadAnalyzed(true);
                    if (meta?.fileName) setUploadedFileName(meta.fileName);
                    if (!isNotResumeAnalysis(a)) {
                      setDraft((d) => mergeAnalysis(d, a));
                      toast.success("CV analyzed successfully! Review the extracted details below.");
                    } else {
                      toast.error(a.headline || NOT_A_RESUME_HEADLINE);
                    }
                  }}
                />

                {!analyzingUpload && uploadAnalyzed && analysis && (
                  <ResumeAnalysisSummary analysis={analysis} />
                )}

                {!analyzingUpload && !uploadAnalyzed && (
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

            {step === "about" && profile && (
              <div className="mb-6 grid gap-2">
                <span className="text-[13px] font-medium">Profile picture</span>
                <AvatarPicker userId={profile.id} avatarUrl={profile.avatar_url} preset={profile.avatar_preset} />
              </div>
            )}
            {step === "about" && <AboutSection draft={draft} set={set} resetCategoriesOnTypeChange />}
            {step === "skills" && <SkillsSection draft={draft} set={set} />}
            {step === "categories" && (
              <CategoriesSection draft={draft} set={set} recommended={analysis?.suggested_categories} />
            )}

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
          <Button variant="ghost" onClick={back} disabled={saving || analyzingUpload}>
            <ArrowLeft size={15} /> Back
          </Button>
          {step === "categories" ? (
            <Button onClick={finish} loading={saving} size="lg" className="h-11">
              {saving ? "Finding your matches…" : "Finish and see matches"}
            </Button>
          ) : step === "upload" ? (
            uploadAnalyzed && !analyzingUpload ? (
              <Button onClick={() => go("about")} size="lg" className="h-11 px-6">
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
  points,
  cta,
  recommended = false,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  badge?: string;
  points: string[];
  cta: string;
  recommended?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border p-6 text-left shadow-[var(--shadow)] transition-all duration-300 ease-out-expo hover:-translate-y-1 active:scale-[0.99] sm:p-7",
        recommended
          ? "border-accent/45 bg-gradient-to-b from-accent-soft/50 via-surface to-surface hover:border-accent"
          : "border-border-strong/75 bg-surface hover:border-accent/55",
      )}
    >
      <div className="flex w-full items-start justify-between gap-3">
        <span
          className={cn(
            "grid size-13 shrink-0 place-items-center rounded-2xl transition-colors",
            recommended
              ? "bg-accent text-accent-fg shadow-sm"
              : "bg-surface-2 text-fg ring-1 ring-border group-hover:bg-accent-soft group-hover:text-accent-ink",
          )}
        >
          {icon}
        </span>
        {badge && (
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              recommended
                ? "border border-accent/25 bg-surface/90 text-accent-ink"
                : "bg-surface-2 text-fg-muted ring-1 ring-border",
            )}
          >
            {badge}
          </span>
        )}
      </div>

      <div className="mt-5">
        <h2 className="text-[19px] font-semibold tracking-tight text-fg">{title}</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-fg-muted">{body}</p>
      </div>

      <ul className="mt-5 grid gap-2.5 border-t border-border/80 pt-5">
        {points.map((point) => (
          <li key={point} className="flex items-start gap-2.5 text-[13.5px] leading-snug text-fg">
            <span
              aria-hidden="true"
              className={cn(
                "mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full",
                recommended ? "bg-accent-soft text-accent-ink" : "bg-surface-2 text-fg-muted",
              )}
            >
              <Check size={10} weight="bold" />
            </span>
            <span className={recommended ? "text-fg" : "text-fg-muted"}>{point}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-6">
        <span
          className={cn(
            "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-all duration-200",
            recommended
              ? "bg-fg text-bg shadow-xs group-hover:bg-accent group-hover:text-accent-fg"
              : "border border-border-strong bg-surface-2/80 text-fg group-hover:border-accent/55 group-hover:bg-accent-soft/55 group-hover:text-accent-ink",
          )}
        >
          <span>{cta}</span>
          <ArrowRight
            size={15}
            weight="bold"
            aria-hidden="true"
            className="transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </button>
  );
}
