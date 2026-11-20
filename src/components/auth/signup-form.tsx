"use client";

import { EnvelopeSimple } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/client";
import { Divider, OAuthButtons } from "./oauth-buttons";

export function SignupForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name")).trim();
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    const errs: Record<string, string> = {};
    if (!name) errs.name = "Tell us your name.";
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = "Enter a valid email.";
    if (password.length < 8) errs.password = "Use at least 8 characters.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    const { data, error } = await createClient().auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
      },
    });
    setLoading(false);
    if (error) {
      setErrors({ form: error.message });
      return;
    }
    if (data.session) {
      router.replace("/onboarding");
      router.refresh();
    } else {
      setSentTo(email);
    }
  };

  if (sentTo) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-soft text-accent-ink">
          <EnvelopeSimple size={22} />
        </span>
        <h2 className="mt-4 font-semibold">Confirm your email</h2>
        <p className="mt-2 text-sm text-fg-muted">
          We sent a link to <span className="font-medium text-fg">{sentTo}</span>. Open it to finish setting up your
          profile.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <OAuthButtons next="/onboarding" />
      <Divider />
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field label="Full name" htmlFor="name" error={errors.name}>
          <Input id="name" name="name" autoComplete="name" placeholder="Ayesha Siddiqui" aria-invalid={!!errors.name} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@university.edu" aria-invalid={!!errors.email} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters.">
          <Input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} />
        </Field>
        {errors.form && (
          <p role="alert" className="rounded-xl border border-danger/30 bg-danger/8 px-3 py-2.5 text-[13px] text-danger">
            {errors.form}
          </p>
        )}
        <Button type="submit" size="lg" loading={loading} className="h-11 text-sm">
          Create account
        </Button>
      </form>
      <p className="text-center text-sm text-fg-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-fg underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
