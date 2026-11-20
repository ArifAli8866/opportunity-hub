"use client";

import { CheckCircle, FileArrowUp, WarningCircle } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ResumeAnalysis } from "@/lib/types";
import { cn } from "@/lib/utils";

const ACCEPT = ".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp";
const MAX = 10 * 1024 * 1024;

type Stage = "idle" | "uploading" | "reading" | "done" | "error";

const STAGE_TEXT: Record<Stage, string> = {
  idle: "",
  uploading: "Uploading securely…",
  reading: "Gemini is reading your resume…",
  done: "Profile filled in",
  error: "",
};

export function ResumeUploader({
  userId,
  goals,
  onAnalyzed,
}: {
  userId: string;
  goals?: string;
  onAnalyzed: (a: ResumeAnalysis) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  const handle = async (f: File) => {
    setError(null);
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ACCEPT.includes(`.${ext}`)) {
      setError(ext === "doc" ? "Old .doc files are not supported. Save as .docx or PDF." : "Use a PDF, Word (.docx), text or image file.");
      setStage("error");
      return;
    }
    if (f.size > MAX) {
      setError("That file is over 10 MB.");
      setStage("error");
      return;
    }
    setFile(f);
    setStage("uploading");
    const path = `${userId}/resume-${Date.now()}.${ext}`;
    const { error: upErr } = await createClient().storage.from("resumes").upload(path, f, { upsert: true, contentType: f.type || undefined });
    if (upErr) {
      setError(upErr.message);
      setStage("error");
      return;
    }
    setStage("reading");
    const res = await fetch("/api/resume/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, goals }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error ?? "Analysis failed");
      setStage("error");
      return;
    }
    setStage("done");
    onAnalyzed(json.analysis as ResumeAnalysis);
  };

  const busy = stage === "uploading" || stage === "reading";

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files[0];
          if (f) handle(f);
        }}
        className={cn(
          "group relative flex w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[1.75rem] border-[1.5px] border-dashed px-6 py-12 text-center transition-colors",
          drag ? "border-accent bg-accent-soft/50" : "border-border-strong bg-surface hover:border-accent/60",
          busy && "cursor-wait",
        )}
      >
        {busy && (
          <div className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-surface-2">
            <motion.div
              className="h-full w-1/3 rounded-full bg-accent"
              animate={{ x: ["-100%", "300%"] }}
              transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
            />
          </div>
        )}
        <span
          className={cn(
            "grid size-14 place-items-center rounded-2xl transition-colors",
            stage === "done" ? "bg-accent-soft text-accent-ink" : stage === "error" ? "bg-danger/10 text-danger" : "bg-surface-2 text-fg-muted group-hover:text-accent-ink",
          )}
        >
          {stage === "done" ? <CheckCircle size={26} weight="duotone" /> : stage === "error" ? <WarningCircle size={26} weight="duotone" /> : <FileArrowUp size={26} weight="duotone" />}
        </span>
        <AnimatePresence mode="wait">
          <motion.div key={stage} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            {stage === "idle" || stage === "error" ? (
              <>
                <p className="font-medium">Drop your resume here, or click to browse</p>
                <p className="mt-1 text-[13px] text-fg-subtle">PDF, Word (.docx), TXT or a photo · up to 10 MB</p>
              </>
            ) : (
              <>
                <p className="font-medium">{STAGE_TEXT[stage]}</p>
                <p className="mt-1 truncate text-[13px] text-fg-subtle">{file?.name}</p>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handle(f);
          e.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="mt-3 text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
