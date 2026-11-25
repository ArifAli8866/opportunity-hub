"use client";

// FAQ: big centred heading over a single ordered grid (1 column on mobile, 2 on desktop)
// so reading and Tab order stay sequential across every viewport.
// A circular chevron badge sits on the left and smoothly rotates 180° as the answer springs open.

import { CaretDown } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/landing/section-heading";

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
];

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);
  const reduced = useReducedMotion();

  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 px-4 pb-12 pt-6 md:pb-16 md:pt-8">
      <SectionHeading
        id="faq-title"
        eyebrow="FAQ"
        title={
          <>
            Frequently asked
            <br />
            questions
          </>
        }
        subtitle="Everything you need to know before you start, from where listings come from to what happens to your resume."
      />

      <div className="mx-auto mt-8 grid max-w-5xl grid-cols-1 items-start gap-3.5 md:mt-10 md:grid-cols-2 md:gap-4">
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
    </section>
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
      initial={reduced ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-6% 0px" }}
      transition={{ type: "spring", stiffness: 120, damping: 22, delay }}
      className={cn(
        "rounded-[1.25rem] transition-colors duration-300",
        open ? "bg-surface-2 ring-1 ring-border" : "bg-bg-subtle hover:bg-surface-2",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
        className="group flex w-full items-center gap-3 rounded-[1.25rem] px-5 py-5 text-left md:px-6"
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
        <span className="text-[15px] font-medium">{qa.q}</span>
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
              transition={{ duration: 0.25 }}
              className="pb-5 pl-[3.5rem] pr-6 text-sm leading-relaxed text-fg-muted md:pl-[3.75rem]"
            >
              {qa.a}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
