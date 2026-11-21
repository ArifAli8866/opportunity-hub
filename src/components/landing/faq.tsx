"use client";

import { Plus } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

const QA = [
  {
    q: "Where do the opportunities come from?",
    a: "We pull from public APIs and listings: Devpost for hackathons; Codeforces, LeetCode and CodeChef for contests; Coursera plus hand-picked free courses; Remotive and Arbeitnow for jobs and internships; and a maintained list of major scholarships and research programs. Every listing links to the original page so you apply at the source.",
  },
  {
    q: "What happens to my resume?",
    a: "Your resume file is never saved. We extract its plain text in memory from your PDF or Word document (.pdf, .doc, .docx) and send only that text to Gemini once to fill in your profile (skills, level, education, interests). You can edit everything it extracts at any time.",
  },
  {
    q: "How is the match score calculated?",
    a: "Each listing is scored from 0 to 100 on skill overlap with your profile, the categories you follow, location or remote fit, deadline, and whether the level suits you. Students do not see senior roles ranked high.",
  },
  {
    q: "Is it free?",
    a: "Yes. Browsing, matching and notifications are free. Pro adds unlimited AI fit analyses and, soon, email alerts.",
  },
  {
    q: "Do I need a resume to start?",
    a: "No. You can skip the upload and enter your level, goals and skills by hand. You can add a resume later from your profile.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="divide-y divide-border border-y border-border">
      {QA.map((item, i) => (
        <div key={item.q}>
          <button
            type="button"
            onClick={() => setOpen(open === i ? null : i)}
            className="flex w-full items-center justify-between gap-6 py-5 text-left"
            aria-expanded={open === i}
          >
            <span className="text-[15px] font-medium">{item.q}</span>
            <motion.span animate={{ rotate: open === i ? 45 : 0 }} className="text-fg-muted">
              <Plus size={16} weight="bold" />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 28 }}
                className="overflow-hidden"
              >
                <p className="max-w-[65ch] pb-5 text-sm leading-relaxed text-fg-muted">{item.a}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
