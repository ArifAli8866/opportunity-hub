import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAllowedCategories } from "@/lib/categories";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { refreshMatchesForUser } from "@/lib/sync";
import { CATEGORIES, type Profile } from "@/lib/types";

const list = z.array(z.string().trim().min(1).max(60)).max(40);

const Body = z.object({
  full_name: z.string().trim().min(1).max(120),
  user_type: z.enum(["student", "professional"]),
  headline: z.string().max(160).nullish(),
  current_level: z.string().max(160).nullish(),
  education: z.string().max(240).nullish(),
  goals: z.string().max(1000).nullish(),
  location: z.string().max(120).nullish(),
  country: z.string().max(80).nullish(),
  open_to_remote: z.boolean(),
  skills: list,
  interests: list,
  preferred_categories: z.array(z.enum(CATEGORIES)).min(1),
  experience: z
    .array(z.object({ title: z.string(), organization: z.string(), period: z.string().optional(), summary: z.string().optional() }))
    .max(20)
    .default([]),
  email_notifications: z.boolean().optional(),
});

/** Save profile (onboarding + settings) and recompute matches. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid profile" }, { status: 400 });
  }
  const dedupe = (a: string[]) => [...new Set(a.map((s) => s.toLowerCase()))];
  const update = {
    ...parsed.data,
    skills: dedupe(parsed.data.skills),
    interests: dedupe(parsed.data.interests),
    preferred_categories: getAllowedCategories(parsed.data.preferred_categories),
    onboarded: true,
  };

  const { data: profile, error } = await supabase
    .from("profiles")
    .update(update)
    .eq("id", user.id)
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let stats = { matches: 0, notified: 0 };
  try {
    stats = await refreshMatchesForUser(createAdminClient(), profile as Profile);
  } catch (err) {
    console.error("match refresh failed", err);
  }
  return NextResponse.json({ ok: true, ...stats });
}
