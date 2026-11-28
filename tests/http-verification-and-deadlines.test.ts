import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkApplicationLinkHttp,
  getDbDeadlineCutoff,
  isOpportunityExpired,
  isSafePublicHost,
  validateApplicationUrl,
  verifyOpportunityListingHttp,
} from "../src/lib/opportunity-trust";

describe("HTTP Application Link Checks & SSRF Protection", () => {
  it("isSafePublicHost correctly identifies safe and unsafe hosts", () => {
    // Restricted / internal hosts
    assert.equal(isSafePublicHost("localhost"), false);
    assert.equal(isSafePublicHost("api.localhost"), false);
    assert.equal(isSafePublicHost("dev.local"), false);
    assert.equal(isSafePublicHost("internal.company.internal"), false);
    assert.equal(isSafePublicHost("router.lan"), false);
    assert.equal(isSafePublicHost("service.corp"), false);
    assert.equal(isSafePublicHost("127.0.0.1"), false);
    assert.equal(isSafePublicHost("10.0.1.20"), false);
    assert.equal(isSafePublicHost("172.16.0.1"), false);
    assert.equal(isSafePublicHost("172.31.255.255"), false);
    assert.equal(isSafePublicHost("192.168.1.1"), false);
    assert.equal(isSafePublicHost("169.254.169.254"), false); // AWS/GCP/Azure instance metadata
    assert.equal(isSafePublicHost("::1"), false);
    assert.equal(isSafePublicHost("0.0.0.0"), false);

    // Legitimate public hosts
    assert.equal(isSafePublicHost("google.com"), true);
    assert.equal(isSafePublicHost("careers.microsoft.com"), true);
    assert.equal(isSafePublicHost("boards.greenhouse.io"), true);
    assert.equal(isSafePublicHost("jobs.lever.co"), true);
    assert.equal(isSafePublicHost("devpost.com"), true);
  });

  it("validateApplicationUrl rejects malformed URLs and internal SSRF targets", () => {
    assert.equal(validateApplicationUrl("").valid, false);
    assert.equal(validateApplicationUrl("not-a-url").valid, false);
    assert.equal(validateApplicationUrl("javascript:alert(1)").valid, false);
    assert.equal(validateApplicationUrl("ftp://files.example.com").valid, false);
    assert.equal(validateApplicationUrl("http://127.0.0.1/admin").valid, false);
    assert.equal(validateApplicationUrl("http://169.254.169.254/computeMetadata/v1/").valid, false);
    assert.equal(validateApplicationUrl("https://localhost:8000").valid, false);
    assert.equal(validateApplicationUrl("http://secret.internal/api").valid, false);

    const valid = validateApplicationUrl("https://jobs.example.com/apply?id=123&utm_source=test");
    assert.equal(valid.valid, true);
    assert.equal(valid.normalizedUrl, "https://jobs.example.com/apply?id=123");
  });

  it("checkApplicationLinkHttp verifies reachable link via HEAD request", async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      assert.equal(init?.method, "HEAD");
      return new Response(null, { status: 200, statusText: "OK" });
    };

    const result = await checkApplicationLinkHttp("https://careers.example.com/jobs/42", {
      fetchFn: mockFetch,
    });
    assert.equal(result.reachable, true);
    assert.equal(result.status, 200);
    assert.equal(result.redirectsFollowed, 0);
  });

  it("checkApplicationLinkHttp falls back from HEAD to GET when server disallows HEAD", async () => {
    let callCount = 0;
    const mockFetch: typeof fetch = async (input, init) => {
      callCount++;
      if (init?.method === "HEAD") {
        return new Response(null, { status: 405, statusText: "Method Not Allowed" });
      }
      return new Response("<html>Job Posting</html>", { status: 200, statusText: "OK" });
    };

    const result = await checkApplicationLinkHttp("https://boards.greenhouse.io/corp/jobs/1", {
      fetchFn: mockFetch,
    });
    assert.equal(result.reachable, true);
    assert.equal(result.status, 200);
    assert.equal(callCount, 2);
  });

  it("checkApplicationLinkHttp safely follows legitimate redirects within max limit", async () => {
    let step = 0;
    const mockFetch: typeof fetch = async () => {
      step++;
      if (step === 1) {
        return new Response(null, {
          status: 301,
          headers: { location: "https://redirected.example.com/final" },
        });
      }
      return new Response(null, { status: 200 });
    };

    const result = await checkApplicationLinkHttp("https://short.example.com/job", {
      fetchFn: mockFetch,
      maxRedirects: 3,
    });
    assert.equal(result.reachable, true);
    assert.equal(result.status, 200);
    assert.equal(result.redirectsFollowed, 1);
    assert.equal(result.finalUrl, "https://redirected.example.com/final");
  });

  it("checkApplicationLinkHttp blocks SSRF redirect to internal metadata endpoint", async () => {
    const mockFetch: typeof fetch = async () => {
      return new Response(null, {
        status: 302,
        headers: { location: "http://169.254.169.254/latest/meta-data/" },
      });
    };

    const result = await checkApplicationLinkHttp("https://sneaky.example.com/redirect", {
      fetchFn: mockFetch,
    });
    assert.equal(result.reachable, false);
    assert.match(result.reason ?? "", /Redirect blocked by security check/);
  });

  it("checkApplicationLinkHttp detects redirect loops exceeding maxRedirects", async () => {
    let redirects = 0;
    const mockFetch: typeof fetch = async () => {
      redirects++;
      return new Response(null, {
        status: 302,
        headers: { location: `https://loop.example.com/step/${redirects}` },
      });
    };

    const result = await checkApplicationLinkHttp("https://loop.example.com/step/0", {
      fetchFn: mockFetch,
      maxRedirects: 2,
    });
    assert.equal(result.reachable, false);
    assert.match(result.reason ?? "", /Exceeded maximum redirect limit of 2/);
  });

  it("checkApplicationLinkHttp retries transient errors and succeeds on retry", async () => {
    let attempts = 0;
    const mockFetch: typeof fetch = async () => {
      attempts++;
      if (attempts === 1) {
        throw new Error("ETIMEDOUT");
      }
      return new Response(null, { status: 200 });
    };

    const result = await checkApplicationLinkHttp("https://transient.example.com/job", {
      fetchFn: mockFetch,
      retries: 1,
    });
    assert.equal(result.reachable, true);
    assert.equal(result.status, 200);
    assert.equal(attempts, 2);
  });

  it("checkApplicationLinkHttp returns unreachable on 404 Not Found", async () => {
    const mockFetch: typeof fetch = async () => {
      return new Response(null, { status: 404, statusText: "Not Found" });
    };

    const result = await checkApplicationLinkHttp("https://dead.example.com/job/gone", {
      fetchFn: mockFetch,
    });
    assert.equal(result.reachable, false);
    assert.equal(result.status, 404);
  });

  it("verifyOpportunityListingHttp combines HTTP reachability with trust rules", async () => {
    const mockFetch: typeof fetch = async () => new Response(null, { status: 200 });

    const verified = await verifyOpportunityListingHttp(
      {
        url: "https://jobs.example.com/123",
        deadline: "2027-01-01T00:00:00Z",
        last_seen_at: new Date().toISOString(),
      },
      new Date(),
      { fetchFn: mockFetch },
    );
    assert.equal(verified.status, "verified");
    assert.equal(verified.valid, true);

    const dead = await verifyOpportunityListingHttp(
      {
        url: "https://jobs.example.com/123",
        deadline: "2027-01-01T00:00:00Z",
        last_seen_at: new Date().toISOString(),
      },
      new Date(),
      { fetchFn: async () => new Response(null, { status: 410 }) },
    );
    assert.equal(dead.status, "invalid_url");
    assert.equal(dead.valid, false);
  });
});

describe("Timezone & Date-Only Deadline Filtering", () => {
  it("getDbDeadlineCutoff returns the current date in Asia/Karachi (PKT)", () => {
    // 2026-11-28 20:00:00 UTC = 2026-11-29 01:00:00 PKT (UTC+5)
    const lateUtc = new Date("2026-11-28T20:00:00.000Z");
    assert.equal(getDbDeadlineCutoff(lateUtc), "2026-11-29");

    // 2026-11-29 04:00:00 UTC = 2026-11-29 09:00:00 PKT
    const morningUtc = new Date("2026-11-29T04:00:00.000Z");
    assert.equal(getDbDeadlineCutoff(morningUtc), "2026-11-29");
  });

  it("preserves date-only deadlines through the full PKT day without premature exclusion", () => {
    // Current time: 2026-11-29 at 10:00 AM PKT (05:00 UTC)
    const midDayPkt = new Date("2026-11-29T05:00:00.000Z");
    const cutoff = getDbDeadlineCutoff(midDayPkt);
    assert.equal(cutoff, "2026-11-29");

    // In SQL: `deadline.gte.2026-11-29`
    // An opportunity with date-only deadline "2026-11-29":
    const opp = {
      deadline: "2026-11-29",
      source: "devpost",
    };

    // DB condition matches ("2026-11-29" >= "2026-11-29")
    assert.equal(opp.deadline >= cutoff, true);

    // In-memory verification: deadline is extended to 23:59:59.999+05:00
    // so at 10:00 AM PKT, it is NOT expired!
    const expiredCheck = isOpportunityExpired(opp, midDayPkt);
    assert.equal(expiredCheck.expired, false);

    // After 23:59:59 PKT (e.g. 2026-11-29 19:01 UTC = 2026-11-30 00:01 PKT), it becomes expired
    const nextDayPkt = new Date("2026-11-29T19:01:00.000Z");
    const expiredNextDay = isOpportunityExpired(opp, nextDayPkt);
    assert.equal(expiredNextDay.expired, true);
  });
});
