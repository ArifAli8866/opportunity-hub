"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { friendlyAuthError } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";
import { Divider, OAuthButtons } from "./oauth-buttons";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm() {
  const params = useSearchParams();
  const rawNext = params.get("next");
  const next =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") && rawNext !== "/"
      ? rawNext
      : "/dashboard";
  const initialQueryError = params.get("error");
  const [errors, setErrors] = useState<Record<string, string>>((): Record<string, string> =>
    initialQueryError ? { form: friendlyAuthError(initialQueryError, "login") } : {},
  );
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  const clearFieldError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key] && !prev.form) return prev;
      const copy = { ...prev };
      delete copy[key];
      delete copy.form;
      return copy;
    });
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    const errs: Record<string, string> = {};
    if (!email) errs.email = "Enter your email address.";
    else if (!EMAIL_RE.test(email)) errs.email = "Enter a valid email address.";
    if (!password) errs.password = "Enter your password.";

    setErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    let succeeded = false;
    try {
      const { error } = await createClient().auth.signInWithPassword({ email, password });
      if (error) {
        setErrors({ form: friendlyAuthError(error, "login") });
        return;
      }
      succeeded = true;
      window.location.replace(next);
    } catch (err) {
      setErrors({ form: friendlyAuthError(err, "login") });
    } finally {
      if (!succeeded) setLoading(false);
    }
  };

  const onReset = async () => {
    const email = (document.getElementById("email") as HTMLInputElement | null)?.value.trim() ?? "";
    if (!email) {
      setErrors({ email: "Enter your email address above first, then click Forgot password." });
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setErrors({ email: "Enter a valid email address to receive a reset link." });
      return;
    }

    setErrors({});
    setResetting(true);
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/dashboard/profile`,
      });
      if (error) {
        setErrors({ form: friendlyAuthError(error, "reset") });
      } else {
        toast.success("If an account exists for that email, a reset link is on its way.");
      }
    } catch (err) {
      setErrors({ form: friendlyAuthError(err, "reset") });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="grid gap-6">
      <OAuthButtons next={next} />
      <Divider />
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@university.edu"
            aria-invalid={!!errors.email}
            onChange={() => clearFieldError("email")}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={!!errors.password}
            onChange={() => clearFieldError("password")}
          />
        </Field>
        <div className="-mt-1 flex justify-end">
          <button
            type="button"
            onClick={onReset}
            disabled={resetting || loading}
            className="min-h-[32px] rounded-lg px-1.5 text-xs font-medium text-fg-muted transition-colors hover:text-fg disabled:opacity-50"
          >
            {resetting ? "Sending reset link…" : "Forgot password?"}
          </button>
        </div>
        {errors.form && (
          <p role="alert" className="rounded-xl border border-danger/30 bg-danger/8 px-3.5 py-2.5 text-[13px] leading-relaxed text-danger">
            {errors.form}
          </p>
        )}
        <Button type="submit" size="lg" loading={loading} disabled={resetting} className="h-11 text-sm">
          Log in
        </Button>
      </form>
      <p className="text-center text-sm text-fg-muted">
        New here?{" "}
        <Link href="/signup" className="font-medium text-fg underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
