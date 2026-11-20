export async function getJSON<T>(url: string, init?: RequestInit, timeoutMs = 20_000): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "User-Agent": "OpportunityHub/1.0 (+aggregator)", Accept: "application/json", ...init?.headers },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}
