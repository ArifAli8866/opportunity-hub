"use client";

// Contact: centred heading, then a two-column block. Left: who reads the messages
// and what's most useful to send. Right: a form posted from the browser to
// Web3Forms (the access key is public by design; the free plan only accepts
// browser submissions). Topic chips shape the email subject, a link field appears
// when it helps, and a hidden honeypot field catches bots.

import { ArrowRight, Bug, Check, CheckCircle, Copy, EnvelopeSimple, Handshake, LinkSimple, Megaphone, PlusCircle, Warning } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/landing/section-heading";

const ACCESS_KEY = (process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY ?? "").trim();
const CONTACT_EMAIL = (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "").trim();

type Topic = { id: string; label: string; icon: Icon; hint: string; wantsLink?: string };

const TOPICS: Topic[] = [
  { id: "source", label: "Suggest a source", icon: PlusCircle, hint: "A site, program or society we should pull opportunities from.", wantsLink: "Link to the site or program" },
  { id: "report", label: "Report a listing", icon: Warning, hint: "Wrong details, expired, or a broken link. Tell us which one.", wantsLink: "Link to the listing" },
  { id: "partner", label: "Partner or sponsor", icon: Handshake, hint: "List your events, run a challenge, or support Wayfind." },
  { id: "feedback", label: "Bug or feedback", icon: Bug, hint: "Something broken, confusing, or an idea that would help." },
  { id: "other", label: "Other", icon: Megaphone, hint: "Anything else on your mind." },
];

const TEAM = [
  { name: "Arif Ali", photo: "/team/arif-ali.webp" },
  { name: "Umair Nawaz", photo: "/team/umair-nawaz.webp" },
  { name: "Arslan Tariq", photo: "/team/arslan-tariq.webp" },
];

type State = "idle" | "sending" | "sent" | "draft" | "error";

type PreparedMessage = {
  subject: string;
  body: string;
  mailtoHref: string;
};

function Rise({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ type: "spring", stiffness: 100, damping: 22, delay: reduced ? 0 : delay }}
    >
      {children}
    </motion.div>
  );
}

export function ContactSection() {
  const [topicId, setTopicId] = useState(TOPICS[0].id);
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState<string | null>(null);
  const [prepared, setPrepared] = useState<PreparedMessage | null>(null);
  const [copied, setCopied] = useState(false);
  const topic = TOPICS.find((t) => t.id === topicId) ?? TOPICS[0];

  async function copyPrepared() {
    if (!prepared) return;
    try {
      await navigator.clipboard.writeText(`Subject: ${prepared.subject}\n\n${prepared.body}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (data.get("botcheck")) return; // honeypot filled: silently ignore
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const link = String(data.get("link") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    const problem = !name || !email
      ? "Please fill in your name and email."
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ? "That email doesn't look right."
        : message.length < 10
          ? "Please write a little more so we can help."
          : null;
    if (problem) {
      setError(problem);
      setState("error");
      return;
    }

    const subject = `Wayfind · ${topic.label} · ${name}`;

    if (!ACCESS_KEY) {
      const lines = [
        `Topic: ${topic.label}`,
        `From: ${name} <${email}>`,
        ...(link ? [`Link: ${link}`] : []),
        "",
        message,
      ];
      const formattedBody = lines.join("\n");
      const mailtoHref = `mailto:${encodeURIComponent(CONTACT_EMAIL)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(formattedBody)}`;
      setPrepared({ subject, body: formattedBody, mailtoHref });
      setCopied(false);
      setError(null);
      setState("draft");
      form.reset();
      return;
    }

    setState("sending");
    setError(null);
    try {
      // Plain form data (not JSON) keeps this a "simple" CORS request: no preflight,
      // which Web3Forms' Cloudflare front end can reject.
      const body = new FormData();
      body.append("access_key", ACCESS_KEY);
      body.append("subject", subject);
      body.append("from_name", "Wayfind website");
      body.append("replyto", email);
      body.append("name", name);
      body.append("email", email);
      body.append("topic", topic.label);
      if (link) body.append("link", link);
      body.append("message", message);
      body.append("page", window.location.href);
      const res = await fetch("https://api.web3forms.com/submit", { method: "POST", body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || "Could not send your message.");
      setState("sent");
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your message.");
      setState("error");
    }
  }

  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-20 px-4 pb-24 pt-8 md:pb-32 md:pt-10">
      <SectionHeading
        id="contact-title"
        eyebrow="Contact"
        title="Get in touch"
        subtitle="Know an opportunity we’re missing, spotted a wrong listing, or want to partner with us? We read every message."
      />

      <div className="mx-auto mt-14 grid max-w-5xl gap-5 md:mt-16 lg:grid-cols-[0.9fr_1.1fr]">
        {/* Left: who reads it, what helps */}
        <Rise delay={0.1} className="h-full">
          <div className="flex h-full flex-col rounded-[2rem] bg-bg-subtle p-8 md:p-10">
            <div className="flex -space-x-2">
              {TEAM.map((m) => (
                <Image key={m.name} src={m.photo} alt={m.name} width={44} height={44} className="size-11 rounded-full object-cover ring-4 ring-bg-subtle" />
              ))}
            </div>
            <h3 className="mt-6 text-[28px] font-semibold leading-[1.05] tracking-tighter">Talk to the team</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
              Arif, Umair and Arslan read every message and reply by email.
            </p>

            <ul className="mt-8 grid gap-4">
              {[
                { icon: PlusCircle, title: "Suggest a source", text: "University societies, local hackathons and scholarships help students the most." },
                { icon: Warning, title: "Report a listing", text: "Paste the link and tell us what’s wrong; we fix it at the next sync." },
                { icon: Handshake, title: "Partner with us", text: "Running an event or a program for students? Let’s list it." },
              ].map(({ icon: I, title, text }) => (
                <li key={title} className="flex gap-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-fg">
                    <I size={18} />
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold tracking-tight">{title}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-fg-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Rise>

        {/* Right: the form */}
        <Rise delay={0.16}>
          <div className="relative overflow-hidden rounded-[2rem] border border-border bg-surface p-6 shadow-[0_30px_80px_-40px_oklch(0.2_0.05_162/0.35)] md:p-8">
            <AnimatePresence mode="wait" initial={false}>
              {state === "sent" ? (
                <motion.div
                  key="sent"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: "spring", stiffness: 200, damping: 22 }}
                  className="flex min-h-[520px] flex-col items-center justify-center text-center"
                >
                  <motion.span
                    initial={{ scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
                    className="grid size-16 place-items-center rounded-full bg-accent-soft text-accent-ink"
                  >
                    <CheckCircle size={34} weight="fill" />
                  </motion.span>
                  <h3 className="mt-5 text-2xl font-semibold tracking-tight">Message sent</h3>
                  <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-fg-muted">
                    Thanks for reaching out. We’ll reply to the email you gave us.
                  </p>
                  <button
                    type="button"
                    onClick={() => setState("idle")}
                    className="mt-6 inline-flex h-11 items-center rounded-xl border border-border px-5 text-sm font-medium transition-colors hover:bg-surface-2"
                  >
                    Send another message
                  </button>
                </motion.div>
              ) : state === "draft" && prepared ? (
                <motion.div
                  key="draft"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: "spring", stiffness: 200, damping: 22 }}
                  className="flex min-h-[520px] flex-col items-center justify-center text-center"
                >
                  <motion.span
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.08 }}
                    className="grid size-16 place-items-center rounded-full bg-accent-soft text-accent-ink"
                  >
                    <EnvelopeSimple size={30} weight="duotone" />
                  </motion.span>
                  <h3 className="mt-5 text-2xl font-semibold tracking-tight">Message ready to send</h3>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-fg-muted">
                    Open it in your email app or copy the formatted message below to send directly to the team.
                  </p>
                  <div className="mt-5 w-full max-w-md rounded-2xl border border-border bg-bg p-4 text-left">
                    <p className="truncate text-xs font-semibold text-fg">{prepared.subject}</p>
                    <pre className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-fg-muted">
                      {prepared.body}
                    </pre>
                  </div>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <a
                      href={prepared.mailtoHref}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-fg px-5 text-sm font-semibold text-bg transition-transform active:scale-[0.98]"
                    >
                      <EnvelopeSimple size={16} weight="bold" />
                      Open in email app
                    </a>
                    <button
                      type="button"
                      onClick={copyPrepared}
                      className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-bg px-4 text-sm font-medium text-fg transition-colors hover:bg-surface-2"
                    >
                      {copied ? <Check size={15} weight="bold" className="text-accent-ink" /> : <Copy size={15} />}
                      {copied ? "Copied" : "Copy message"}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPrepared(null);
                      setCopied(false);
                      setState("idle");
                    }}
                    className="mt-4 text-xs font-medium text-fg-muted underline-offset-4 hover:text-fg hover:underline"
                  >
                    Send another message
                  </button>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onSubmit={onSubmit}
                  onChange={() => {
                    if (state === "error") {
                      setError(null);
                      setState("idle");
                    }
                  }}
                  noValidate
                  className="grid gap-5"
                >
                  {/* Topic */}
                  <fieldset>
                    <legend className="text-sm font-medium">What’s it about?</legend>
                    <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup">
                      {TOPICS.map((t) => {
                        const on = t.id === topicId;
                        const I = t.icon;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => setTopicId(t.id)}
                            className={cn(
                              "relative inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors",
                              on ? "text-bg" : "bg-bg-subtle text-fg-muted hover:text-fg",
                            )}
                          >
                            {on && <motion.span layoutId="contact-topic" transition={{ type: "spring", stiffness: 380, damping: 32 }} className="absolute inset-0 rounded-full bg-fg" />}
                            <I size={14} className="relative" />
                            <span className="relative">{t.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.p
                        key={topic.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18 }}
                        className="mt-2.5 text-[13px] text-fg-subtle"
                      >
                        {topic.hint}
                      </motion.p>
                    </AnimatePresence>
                  </fieldset>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Your name" name="name" placeholder="Ayesha Khan" autoComplete="name" required />
                    <Field label="Email" name="email" type="email" placeholder="you@university.edu" autoComplete="email" required />
                  </div>

                  <AnimatePresence initial={false}>
                    {topic.wantsLink && (
                      <motion.div
                        key="link"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ type: "spring", stiffness: 260, damping: 30 }}
                        className="overflow-hidden"
                      >
                        <Field label={topic.wantsLink} name="link" type="url" placeholder="https://" optional icon={<LinkSimple size={15} />} />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <label className="grid gap-2">
                    <span className="text-sm font-medium">Message</span>
                    <textarea
                      name="message"
                      required
                      rows={5}
                      maxLength={3000}
                      placeholder="Tell us what you have in mind…"
                      className="min-h-[132px] resize-y rounded-xl border border-border bg-bg px-3.5 py-3 text-[15px] leading-relaxed outline-none transition-[border-color,box-shadow] placeholder:text-fg-subtle focus:border-accent focus:ring-4 focus:ring-accent/15"
                    />
                  </label>

                  {/* Honeypot: hidden from people, tempting to bots */}
                  <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

                  <AnimatePresence>
                    {state === "error" && error && (
                      <motion.p
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        role="alert"
                        className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
                      >
                        {error}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <button
                    type="submit"
                    disabled={state === "sending"}
                    className="group inline-flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-fg text-[15px] font-semibold text-bg transition-[transform,opacity] active:scale-[0.98] disabled:opacity-70"
                  >
                    {state === "sending" ? (
                      <>
                        <span className="size-4 animate-spin rounded-full border-2 border-bg border-r-transparent" /> Sending…
                      </>
                    ) : (
                      <>
                        Send message <ArrowRight size={16} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
                      </>
                    )}
                  </button>
                  <p className="-mt-1 text-center text-xs text-fg-subtle">We only use your email to reply to you.</p>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </Rise>
      </div>
    </section>
  );
}

function Field({
  label,
  name,
  type = "text",
  placeholder,
  autoComplete,
  required,
  optional,
  icon,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  optional?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <label className="grid gap-2">
      <span className="flex items-center justify-between text-sm font-medium">
        {label}
        {optional && <span className="text-xs font-normal text-fg-subtle">Optional</span>}
      </span>
      <span className="relative flex items-center">
        {icon && <span className="pointer-events-none absolute left-3.5 text-fg-subtle">{icon}</span>}
        <input
          name={name}
          type={type}
          required={required}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={200}
          className={cn(
            "h-11 w-full rounded-xl border border-border bg-bg text-[15px] outline-none transition-[border-color,box-shadow] placeholder:text-fg-subtle focus:border-accent focus:ring-4 focus:ring-accent/15",
            icon ? "pl-10 pr-3.5" : "px-3.5",
          )}
        />
      </span>
    </label>
  );
}
