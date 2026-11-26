import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAllowedCategories } from "@/lib/categories";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { refreshMatchesForUser } from "@/lib/sync";
import { CATEGORIES, type Profile } from "@/lib/types";

const tagList = z
  .array(z.string())
  .transform((items) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of items) {
      const cleaned = raw.trim().slice(0, 120);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(key);
    }
    return out;
  });

const Body = z.object({
  full_name: z.string().trim().min(1, "Please enter your full name.").max(160),
  user_type: z.enum(["student", "professional"]),
  headline: z.string().max(240).nullish(),
  current_level: z.string().max(240).nullish(),
  education: z.string().max(400).nullish(),
  goals: z.string().max(2000).nullish(),
  location: z.string().max(160).nullish(),
  country: z.string().max(120).nullish(),
  open_to_remote: z.boolean(),
  skills: tagList,
  interests: tagList,
  preferred_categories: z.array(z.enum(CATEGORIES)).min(1, "Select at least one category."),
  experience: z
    .array(z.object({ title: z.string(), organization: z.string(), period: z.string().optional(), summary: z.string().optional() }))
    .max(50)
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
    const issue = parsed.error.issues[0];
    const field = issue?.path?.length ? `${issue.path.join(".")}: ` : "";
    return NextResponse.json(
      { error: issue ? `${field}${issue.message}` : "Invalid profile details. Please review your entries." },
      { status: 400 },
    );
  }
  const update = {
    ...parsed.data,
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
