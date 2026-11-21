"use client";

// FAQ: big centred heading over two independent columns of soft rounded cards.
// The "+" sits on the left and turns into a "×" as the answer springs open.

import { Plus } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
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
    a: "Official APIs and pages whose rules allow it: Devpost, MLH and Unstop for hackathons; Google Developer Groups chapters across Pakistani cities and universities for events; Codeforces for contests; Microsoft Learn for free courses; Remotive and Arbeitnow for jobs and internships; and a hand-checked list of scholarships and research programs such as HEC, Chevening and Commonwealth. We read each site's robots.txt first, never get around bot protection, and never scrape sites whose terms forbid it, such as LinkedIn, LeetCode or Coursera. Every listing links to the original page so you apply at the source.",
  },
  {
    q: "What happens to my resume?",
    a: "Your resume file is never saved. We extract its plain text in memory from your PDF or Word document (.pdf, .doc, .docx) and send only that text to Gemini once to fill in your profile: skills, level, education and interests. You can edit everything it extracts at any time.",
  },
  {
    q: "Do I need a resume to start?",
    a: "No. Skip the upload and enter your level, goals and skills by hand. You can add a resume later from your profile.",
  },
  {
    q: "How is the match score calculated?",
    a: "Each listing gets a score from 0 to 100 based on skill overlap with your profile, the categories you follow, location or remote fit, the deadline, and whether the level suits you. Students don't see senior roles ranked high.",
  },
  {
    q: "How often are listings updated?",
    a: "Every source is synced once a day. New listings are scored for you as soon as they arrive.",
  },
  {
    q: "How do notifications work?",
    a: "When a new listing scores 70 or more for you, it shows up in your in-app notifications and on your dashboard. Email alerts are coming next.",
  },
  {
    q: "Will I see hackathons near me?",
    a: "Yes. Add your city and country to your profile and in-person events near you score higher, alongside remote ones if you're open to remote.",
  },
  {
    q: "What is an AI fit analysis?",
    a: "Open any listing and ask Gemini how well it fits you: your strengths for it, the gaps, and concrete next steps. The free plan includes 5 new analyses a day; ones you've already opened are saved.",
  },
  {
    q: "Is it free?",
    a: "Yes. Browsing, matching, notifications and saving are free. Pro will add unlimited AI fit analyses and email alerts. It isn't live yet, so nobody is charged today.",
  },
  {
    q: "Is Wayfind only for students?",
    a: "It's built with students in mind, but professionals can use it too. Choose \"professional\" in your profile and listings aimed at professionals score higher, and senior roles are no longer pushed down.",
  },
  {
    q: "How do I sign in?",
    a: "With email and password, Google or GitHub. Your profile and saved listings follow you to any device.",
  },
  {
    q: "Can I track what I've applied to?",
    a: "Yes. Save any listing, then mark it as applied. Your saved page keeps both lists in one place.",
  },
];

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);
  // Two independent columns, filled alternately so related questions sit side by side.
  const cols = [0, 1].map((c) => QA_LIST.map((qa, i) => ({ qa, i })).filter(({ i }) => i % 2 === c));

  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 px-4 pb-24 pt-8 md:pb-32">
      <div className="mx-auto max-w-2xl text-center">
        <motion.h2
          id="faq-title"
          className="text-4xl font-semibold leading-[1.02] tracking-tighter md:text-6xl"
          initial={{ opacity: 0, y: 24, filter: "blur(10px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: true, margin: "-10% 0px" }}
          transition={{ type: "spring", stiffness: 90, damping: 20 }}
        >
          Frequently asked
          <br />
          questions
        </motion.h2>
        <motion.p
          className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-fg-muted"
          initial={{ opacity: 0, y: 16, filter: "blur(8px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: true, margin: "-10% 0px" }}
          transition={{ type: "spring", stiffness: 90, damping: 20, delay: 0.08 }}
        >
          Everything you need to know before you start, from where listings come from to what happens to your resume.
        </motion.p>
      </div>

      <div className="mx-auto mt-14 grid max-w-5xl items-start gap-4 md:mt-16 md:grid-cols-2 md:gap-5">
        {cols.map((col, c) => (
          <div key={c} className="grid gap-4 md:gap-5">
            {col.map(({ qa, i }, row) => (
              <FaqCard
                key={qa.q}
                qa={qa}
                open={open === i}
                onToggle={() => setOpen(open === i ? null : i)}
                delay={row * 0.05 + c * 0.03}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function FaqCard({ qa, open, onToggle, delay }: { qa: QA; open: boolean; onToggle: () => void; delay: number }) {
  const id = useId();
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-6% 0px" }}
      transition={{ type: "spring", stiffness: 110, damping: 20, delay }}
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
        className="flex w-full items-center gap-4 px-5 py-5 text-left md:px-6"
      >
        <motion.span
          animate={{ rotate: open ? 45 : 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
          className={cn("grid size-5 shrink-0 place-items-center", open ? "text-accent" : "text-fg")}
        >
          <Plus size={18} weight="bold" />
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
