import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Turns an event's free-text location into coordinates using OpenStreetMap's
 * Nominatim. Signed-in users only. Results are cached in memory and on the CDN
 * (an address doesn't move), which keeps us well inside Nominatim's usage policy
 * (max 1 request/second, identify the app, cache results).
 *
 * Long venue strings often fail as a whole ("Room 4, Main Building, ST-16 Road,
 * Karachi"), so we retry with the trailing parts, down to "City, Country".
 */

type Hit = { lat: number; lng: number; label: string; precision: "exact" | "approximate" };

const cache = new Map<string, Hit | null>();
const UA = "Wayfind/1.0 (student opportunity finder; https://opportunity-hub-taupe.vercel.app)";
let lastCall = 0;

async function politeFetch(url: string) {
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  return fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en" }, signal: AbortSignal.timeout(8000) });
}

function candidates(raw: string): string[] {
  // Treat " - ", " | ", " @ " and " · " like commas: "Stan HQ - Toronto" -> "Stan HQ, Toronto".
  const clean = raw
    .replace(/\s+/g, " ")
    .replace(/\s+[-–—|@·]\s+/g, ", ")
    .replace(/\s*,\s*/g, ", ")
    .trim();
  const parts = clean.split(", ").filter(Boolean);
  const out = [clean];
  // Progressively drop leading parts: venue -> street -> city, country.
  for (let i = 1; i < parts.length - 1 && out.length < 3; i++) out.push(parts.slice(i).join(", "));
  if (parts.length > 2) out.push(parts.slice(-2).join(", "));
  if (parts.length === 2) out.push(parts[1]);
  return [...new Set(out)].slice(0, 3);
}

async function geocode(q: string): Promise<Hit | null> {
  const tries = candidates(q);
  for (const [i, attempt] of tries.entries()) {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(attempt)}`;
    const res = await politeFetch(url).catch(() => null);
    if (!res?.ok) continue;
    const rows = (await res.json().catch(() => [])) as Array<{ lat: string; lon: string; display_name: string }>;
    if (rows[0]) {
      return {
        lat: Number(rows[0].lat),
        lng: Number(rows[0].lon),
        label: rows[0].display_name,
        precision: i === 0 ? "exact" : "approximate",
      };
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2 || q.length > 200 || /^(online|remote|virtual|worldwide|anywhere)$/i.test(q)) {
    return NextResponse.json({ error: "Not a physical location" }, { status: 400 });
  }

  const key = q.toLowerCase();
  let hit = cache.get(key);
  if (hit === undefined) {
    hit = await geocode(q);
    cache.set(key, hit);
    if (cache.size > 2000) cache.delete(cache.keys().next().value as string);
  }

  if (!hit) return NextResponse.json({ error: "Location not found" }, { status: 404, headers: { "Cache-Control": "private, max-age=3600" } });
  return NextResponse.json(hit, { headers: { "Cache-Control": "private, max-age=2592000" } });
}
