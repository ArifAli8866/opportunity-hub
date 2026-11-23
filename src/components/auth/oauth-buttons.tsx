"use client";

import { GithubLogo, GoogleLogo } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { friendlyAuthError } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";

export function OAuthButtons({ next = "/dashboard" }: { next?: string }) {
  const [loading, setLoading] = useState<"google" | "github" | null>(null);

  const signIn = async (provider: "google" | "github") => {
    setLoading(provider);
    let redirected = false;
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
      });
      if (error) {
        toast.error(friendlyAuthError(error, "oauth"));
        return;
      }
      if (data?.url) redirected = true;
    } catch (err) {
      toast.error(friendlyAuthError(err, "oauth"));
    } finally {
      if (!redirected) setLoading(null);
    }
  };

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="h-11 text-sm"
        loading={loading === "google"}
        disabled={loading !== null}
        onClick={() => signIn("google")}
      >
        {loading !== "google" && <GoogleLogo size={17} weight="bold" />}
        Google
      </Button>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="h-11 text-sm"
        loading={loading === "github"}
        disabled={loading !== null}
        onClick={() => signIn("github")}
      >
        {loading !== "github" && <GithubLogo size={17} weight="fill" />}
        GitHub
      </Button>
    </div>
  );
}

export function Divider({ label = "or with email" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-xs text-fg-subtle">
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
