"use client";

// Compact FAQ accordion list paired alongside the Contact form on large screens,
// and stacked separately on mobile/tablet screens.

import { CaretDown } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

type QA = { q: string; a: string };

const QA_LIST: QA[] = [
  {
    q: "What is Wayfind?",
    a: "One feed of internships, jobs, research programs, hackathons, scholarships, courses, coding contests and tech events, ranked against your resume. Instead of checking a dozen sites, you see what fits you first.",
  },
  {
    q: "Where do the opportunities come from?",
    a: "Official APIs and pages whose rules allow it: Devpost, MLH and Unstop for hackathons; Google Developer Groups chapters for events; Codeforces for contests; Microsoft Learn for free courses; Remotive and Arbeitnow for jobs and internships; and curated scholarships and research programs such as HEC, Chevening and Commonwealth. Every listing links to the original page so you apply at the source.",
  },
  {
    q: "What happens to my resume?",
    a: "Your resume file is never saved. We extract its plain text in memory from your PDF or Word document (.pdf, .doc, .docx) and send only that text to Gemini once to fill in your profile: skills, level, education and interests. You can edit everything it extracts at any time.",
  },
  {
    q: "How is the match score calculated?",
    a: "Each listing gets a score from 0 to 100 based on skill overlap with your profile, the categories you follow, location or remote fit, the deadline, and whether the level suits you. Students don't see senior roles ranked high.",
  },
  {
    q: "Is Wayfind free, and can I pick my own categories?",
    a: "Yes. Wayfind is free forever with access to every category and 5 new AI fit analyses per day. During onboarding—and anytime in your Profile—you choose exactly which categories appear in your portal, or click Select all to see everything.",
  },
];

export function FaqList() {
  const [open, setOpen] = useState<number | null>(0);
  const reduced = useReducedMotion();

  return (
    <div className="grid grid-cols-1 gap-2.5">
      {QA_LIST.map((qa, i) => (
        <FaqCard
          key={qa.q}
          qa={qa}
          open={open === i}
          onToggle={() => setOpen(open === i ? null : i)}
          delay={Math.min(i, 6) * 0.03}
          reduced={!!reduced}
        />
      ))}
    </div>
  );
}

function FaqCard({
  qa,
  open,
  onToggle,
  delay,
  reduced,
}: {
  qa: QA;
  open: boolean;
  onToggle: () => void;
  delay: number;
  reduced: boolean;
}) {
  const id = useId();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-6% 0px" }}
      transition={{ type: "spring", stiffness: 120, damping: 22, delay }}
      className={cn(
        "rounded-[1.15rem] transition-colors duration-300",
        open ? "bg-surface-2 ring-1 ring-border" : "bg-bg-subtle hover:bg-surface-2",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
        className="group flex w-full items-center gap-3 rounded-[1.15rem] px-4 py-4 text-left sm:px-5"
      >
        <motion.span
          aria-hidden="true"
          initial={false}
          animate={{ rotate: open ? 180 : 0 }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 24 }}
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-200",
            open
              ? "bg-accent-soft text-accent-ink"
              : "bg-fg/[0.06] text-fg-muted group-hover:bg-fg/[0.1] group-hover:text-fg",
          )}
        >
          <CaretDown size={13} weight="bold" />
        </motion.span>
        <span className="text-[14.5px] font-medium sm:text-[15px]">{qa.q}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 30 }}
            className="overflow-hidden"
          >
            <motion.p
              initial={{ y: -4, filter: "blur(4px)" }}
              animate={{ y: 0, filter: "blur(0px)" }}
              exit={{ y: -4, filter: "blur(4px)" }}
              transition={{ duration: 0.2 }}
              className="pb-4 pl-[3.25rem] pr-5 text-[13.5px] leading-relaxed text-fg-muted sm:pl-[3.5rem]"
            >
              {qa.a}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
