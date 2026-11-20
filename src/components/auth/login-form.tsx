"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/client";
import { Divider, OAuthButtons } from "./oauth-buttons";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/dashboard";
  const [error, setError] = useState<string | null>(params.get("error"));
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    if (error) {
      setError(error.message === "Invalid login credentials" ? "Email or password is incorrect." : error.message);
      setLoading(false);
      return;
    }
    router.replace(next.startsWith("/") ? next : "/dashboard");
    router.refresh();
  };

  const onReset = async () => {
    const email = (document.getElementById("email") as HTMLInputElement | null)?.value;
    if (!email) {
      setError("Enter your email above first, then click reset.");
      return;
    }
    setResetting(true);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/dashboard/profile`,
    });
    setResetting(false);
    if (error) setError(error.message);
    else toast.success("Check your inbox for a reset link.");
  };

  return (
    <div className="grid gap-6">
      <OAuthButtons next={next} />
      <Divider />
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@university.edu" />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="current-password" required minLength={6} />
        </Field>
        <div className="-mt-1 flex justify-end">
          <button type="button" onClick={onReset} disabled={resetting} className="text-xs text-fg-muted hover:text-fg">
            {resetting ? "Sending…" : "Forgot password?"}
          </button>
        </div>
        {error && (
          <p role="alert" className="rounded-xl border border-danger/30 bg-danger/8 px-3 py-2.5 text-[13px] text-danger">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" loading={loading} className="h-11 text-sm">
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
