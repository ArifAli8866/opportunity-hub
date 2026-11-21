import { BOT_UA } from "./polite";

/** Plain JSON GET for documented official APIs (Remotive, Arbeitnow). Scrapers use ./polite. */
export async function getJSON<T>(url: string, init?: RequestInit, timeoutMs = 20_000): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "User-Agent": BOT_UA, Accept: "application/json", ...init?.headers },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}
