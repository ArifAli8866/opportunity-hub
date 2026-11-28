import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { deleteUserAccount } from "@/lib/account-deletion";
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

export const ProfileBodySchema = z.object({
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

const Body = ProfileBodySchema;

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

  const admin = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;
  const profilePayload = {
    id: user.id,
    email: user.email ?? null,
    ...update,
  };

  const { data: savedRows, error } = await admin
    .from("profiles")
    .upsert(profilePayload, { onConflict: "id" })
    .select("*");
  if (error) {
    console.error("profile save error:", error);
    return NextResponse.json({ error: error.message || "Failed to save profile" }, { status: 500 });
  }

  const profile = (savedRows && savedRows.length > 0 ? savedRows[0] : profilePayload) as Profile;

  let stats = { matches: 0, notified: 0 };
  try {
    stats = await refreshMatchesForUser(admin, profile as Profile);
  } catch (err) {
    console.error("match refresh failed", err);
  }
  const res = NextResponse.json({ ok: true, ...stats });
  res.cookies.set("wayfind_onboarded", "1", {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return res;
}

/** Permanently delete current user account and all personal data. */
export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const result = await deleteUserAccount(user.id);
  if (!result.success) {
    return NextResponse.json({ error: result.error ?? "Failed to delete account" }, { status: 500 });
  }

  // Sign out user session
  await supabase.auth.signOut().catch(() => {});

  const res = NextResponse.json({ ok: true, message: "Account deleted successfully" });
  res.cookies.set("wayfind_onboarded", "", {
    path: "/",
    maxAge: 0,
  });
  return res;
}
