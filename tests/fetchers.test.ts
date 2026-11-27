import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePeriod } from "../src/lib/sources/devpost";
import { statesWorldwideEligibility } from "../src/lib/sources/unstop";
import { pakistanPlace } from "../src/lib/sources/pakistan";
import { clistLink } from "../src/lib/sources/contests";
import { mlhSeason } from "../src/lib/sources/mlh";
import { getCurated } from "../src/lib/sources/curated";
import { fetchGdgPakistan } from "../src/lib/sources/gdg";
import { looksLikeChallenge } from "../src/lib/sources/polite";

describe("existing source helpers", () => {
  it("parsePeriod parses Devpost ranges", () => {
    const [s, e] = parsePeriod("Oct 30 - Dec 04, 2026");
    assert.equal(s?.toISOString(), "2026-10-30T00:00:00.000Z");
    assert.equal(e?.toISOString(), "2026-12-04T23:59:00.000Z");
  });

  it("statesWorldwideEligibility rejects false friends and accepts explicit worldwide eligibility", () => {
    assert.equal(statesWorldwideEligibility("<p>Who can join: students worldwide.</p>"), true);
    assert.equal(statesWorldwideEligibility("<p>Open to all college students across 1st year, 2nd year.</p>"), false);
    assert.equal(statesWorldwideEligibility("<p>Built by founders worldwide.</p>"), false);
  });

  it("pakistanPlace validates Pakistani cities and keeps Hyderabad Pakistan-only", () => {
    assert.equal(pakistanPlace("Lahore"), "Lahore");
    assert.equal(pakistanPlace("Hyderabad"), null);
    assert.equal(pakistanPlace("Hyderabad, Pakistan"), "Hyderabad");
    assert.equal(pakistanPlace("Arcadia, California"), null);
  });

  it("clistLink repairs glued paths and falls back on foreign hosts", () => {
    assert.equal(clistLink("https://www.codechef.comSTART266", "codechef.com", "https://www.codechef.com/contests"), "https://www.codechef.com/START266");
    assert.equal(clistLink("https://evil.example/x", "codechef.com", "https://www.codechef.com/contests"), "https://www.codechef.com/contests");
  });

  it("mlhSeason computes Aug-Jul season year", () => {
    assert.equal(mlhSeason(new Date("2026-09-01T00:00:00Z")), 2027);
    assert.equal(mlhSeason(new Date("2026-03-01T00:00:00Z")), 2026);
  });
});

describe("Epic A curated & polite & GDG fixes", () => {
  it("curated items set deadline_state=check_source, fix ICPC Topi URL, mark DAAD RISE open_to_pakistan=no", () => {
    const prevToken = process.env.KAGGLE_API_TOKEN;
    delete process.env.KAGGLE_API_TOKEN;
    delete process.env.KAGGLE_USERNAME;
    delete process.env.KAGGLE_KEY;
    try {
      const items = getCurated();
      const chevening = items.find((i) => i.external_id === "chevening");
      assert.equal(chevening?.deadline_state, "check_source");

      const icpcTopi = items.find((i) => i.external_id === "icpc-asia-topi");
      assert.equal(icpcTopi?.url, "https://icpc.global/regionals/finder");
      assert.ok(!icpcTopi?.url.includes("2026"));

      const daad = items.find((i) => i.external_id === "daad-rise");
      assert.equal(daad?.open_to_pakistan, "no");

      assert.ok(items.some((i) => i.external_id === "kaggle-comps"));
    } finally {
      if (prevToken !== undefined) process.env.KAGGLE_API_TOKEN = prevToken;
    }
  });

  it("curated omits kaggle-comps when KAGGLE_API_TOKEN is configured", () => {
    const prev = process.env.KAGGLE_API_TOKEN;
    process.env.KAGGLE_API_TOKEN = "dummy-token";
    try {
      const items = getCurated();
      assert.equal(items.some((i) => i.external_id === "kaggle-comps"), false);
    } finally {
      if (prev === undefined) delete process.env.KAGGLE_API_TOKEN;
      else process.env.KAGGLE_API_TOKEN = prev;
    }
  });

  it("curated programmes whose own text names Pakistan are open to Pakistan; explicit no stays", () => {
    const items = getCurated();
    const fulbright = items.find((i) => i.external_id === "fulbright");
    assert.equal(fulbright?.open_to_pakistan, "yes");

    const daadRise = items.find((i) => i.external_id === "daad-rise");
    assert.equal(daadRise?.open_to_pakistan, "no");

    const googleGen = items.find((i) => i.external_id === "google-gen");
    assert.equal(googleGen?.open_to_pakistan, undefined);
  });

  it("looksLikeChallenge does not treat a plain 503 outage as a bot challenge", () => {
    const plain503 = new Response("Service Unavailable", { status: 503 });
    assert.equal(looksLikeChallenge(plain503, "Service Unavailable"), false);

    const cf503 = new Response("Just a moment...", { status: 503, headers: { "cf-mitigated": "challenge" } });
    assert.equal(looksLikeChallenge(cf503, "Just a moment..."), true);
  });

  it("fetchGdgPakistan returns partial checkpointed events when time budget expires", async () => {
    const future = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const chapterHtml = (evUrl: string) =>
      `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
        props: { pageProps: { prerenderData: { upcomingEvents: { results: [{ title: "DevFest Lahore", start_date: future, url: evUrl }] } } } },
      })}</script>`;
    const eventHtml = (id: number, evUrl: string) =>
      `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
        props: {
          pageProps: {
            customBlockData: {
              eventData: {
                id,
                title: `DevFest Event ${id}`,
                start_date: future,
                venue_city: "Lahore",
                audience_type: "IN_PERSON",
                url: evUrl,
              },
            },
          },
        },
      })}</script>`;

    let calls = 0;
    const mockFetch = async (url: string) => {
      calls++;
      if (url.endsWith("/sitemap.xml")) return `<sitemapindex></sitemapindex>`;
      if (url.endsWith("/gdg-lahore/")) return chapterHtml("https://gdg.community.dev/events/101/");
      if (url.endsWith("/gdg-kolachi/")) return chapterHtml("https://gdg.community.dev/events/102/");
      if (url.endsWith("/events/101/")) {
        await new Promise((r) => setTimeout(r, 30));
        return eventHtml(101, url);
      }
      if (url.endsWith("/events/102/")) {
        await new Promise((r) => setTimeout(r, 120));
        return eventHtml(102, url);
      }
      return "";
    };

    const items = await fetchGdgPakistan({ fetchText: mockFetch, totalBudgetMs: 60 });
    assert.ok(items.length >= 1, "should return already-parsed events instead of throwing on budget");
    assert.ok(calls >= 2);
  });
});
