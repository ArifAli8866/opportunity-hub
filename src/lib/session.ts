import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return { supabase, user, profile: profile as Profile | null };
});

/** For pages that require a signed-in, onboarded user. */
export async function requireProfile() {
  const s = await getSession();
  if (!s.user) redirect("/login");
  if (!s.profile?.onboarded) redirect("/onboarding");
  return { ...s, user: s.user, profile: s.profile };
}
