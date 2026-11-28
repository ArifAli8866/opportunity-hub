import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fetchRemoshiftWithCheckpoint, isTechInternship, parsePageCursor } from "../src/lib/sources/remoshift";

describe("RemoShift: remote tech internships source", () => {
  it("isTechInternship correctly filters tech roles and rejects non-tech roles", () => {
    // Tech & Engineering internships should be accepted
    assert.equal(isTechInternship("2027 Summer Internship Program - Data Science Intern"), true);
    assert.equal(isTechInternship("Summer Internship | Front-End Engineer"), true);
    assert.equal(isTechInternship("Summer Internship | Software Engineer Full Stack | Back-End"), true);
    assert.equal(isTechInternship("AI Engineer Intern"), true);
    assert.equal(isTechInternship("Intern – Java"), true);
    assert.equal(isTechInternship("Intern - MERN stack"), true);
    assert.equal(isTechInternship("Cloud Architect Internship"), true);
    assert.equal(isTechInternship("Cybersecurity Intern"), true);
    assert.equal(isTechInternship("Machine Learning Intern"), true);

    // Non-tech roles should be strictly rejected
    assert.equal(isTechInternship("Internship: Business Development Representative"), false);
    assert.equal(isTechInternship("Marketing & Business Development Internship"), false);
    assert.equal(isTechInternship("Unpaid HR and Recruiting Internship"), false);
    assert.equal(isTechInternship("Intern - Commercial Sales"), false);
    assert.equal(isTechInternship("Growth marketer & Social Media Intern"), false);
    assert.equal(isTechInternship("Internship in Clinical Research"), false);
    assert.equal(isTechInternship("Internship"), false);
  });

  it("parsePageCursor extracts page number safely", () => {
    assert.equal(parsePageCursor("page:5"), 5);
    assert.equal(parsePageCursor("page:1"), 1);
    assert.equal(parsePageCursor(null), 1);
    assert.equal(parsePageCursor("invalid"), 1);
  });

  it("fetchRemoshiftWithCheckpoint maps fields to OpportunityInput schema correctly", async () => {
    const mockData = {
      meta: { total: 2, page: 1, per: 25 },
      jobs: [
        {
          id: "remo-1",
          title: "Full-Stack Software Engineering Intern",
          company: "CloudScale Technologies",
          location: "Remote - Worldwide",
          salary: "$30/hr",
          source: "Ashby",
          posted_at: "2026-11-20T10:00:00Z",
          work_anywhere: true,
          apply_url: "https://jobs.ashbyhq.com/cloudscale/intern-1",
          detail_url: "https://remoshift.com/job/full-stack-intern-remo-1",
        },
        {
          id: "remo-2",
          title: "Sales and Marketing Intern",
          company: "AdCorp",
          location: "Remote",
          salary: null,
          source: "Lever",
          posted_at: "2026-11-20T10:00:00Z",
          work_anywhere: false,
          apply_url: "https://jobs.lever.co/adcorp/sales-intern",
          detail_url: "https://remoshift.com/job/sales-intern-remo-2",
        },
      ],
    };

    const mockFetch = async () => mockData;

    const res = await fetchRemoshiftWithCheckpoint({
      fetchJSON: mockFetch,
      maxPages: 1,
      paceMs: 0,
    });

    // Sales intern must be skipped, only tech intern kept
    assert.equal(res.items.length, 1);
    const item = res.items[0]!;

    assert.equal(item.source, "remoshift");
    assert.equal(item.external_id, "remo-1");
    assert.equal(item.category, "internships");
    assert.equal(item.title, "Full-Stack Software Engineering Intern");
    assert.equal(item.organization, "CloudScale Technologies");
    assert.equal(item.is_remote, true);
    assert.equal(item.is_free, true);
    assert.equal(item.cost_kind, "free_to_apply");
    assert.equal(item.open_to_pakistan, "yes");
    assert.equal(item.reward, "$30/hr");
    assert.equal(item.url, "https://jobs.ashbyhq.com/cloudscale/intern-1");
    assert.ok(item.tags.includes("fullstack"));
  });
});
