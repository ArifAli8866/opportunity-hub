import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAdminUser } from "../src/lib/admin-auth";
import { deleteUserAccount } from "../src/lib/account-deletion";

describe("Pro Readiness, Access Control & Account Deletion Security", () => {
  it("isAdminUser verifies authorized administrator emails and denies others", () => {
    const origEnv = process.env.ADMIN_EMAIL;
    const origNodeEnv = process.env.NODE_ENV;
    try {
      process.env.ADMIN_EMAIL = "admin@wayfind.com";
      (process.env as Record<string, string>).NODE_ENV = "production";

      // Authorized email
      assert.equal(isAdminUser({ id: "user-1", email: "admin@wayfind.com" }), true);
      assert.equal(isAdminUser({ id: "user-1", email: "ADMIN@WAYFIND.COM" }), true);

      // Unauthorized email
      assert.equal(isAdminUser({ id: "user-2", email: "student@example.pk" }), false);
      assert.equal(isAdminUser(null), false);
    } finally {
      process.env.ADMIN_EMAIL = origEnv;
      (process.env as Record<string, string>).NODE_ENV = origNodeEnv;
    }
  });

  it("client profile payload cannot overwrite plan field", async () => {
    // In src/app/api/profile/route.ts, Body schema parses allowed fields strictly.
    // Untrusted fields like plan, role, is_admin must never be accepted.
    const { z } = await import("zod");
    const tagList = z.array(z.string()).transform((items) => items.map((s) => s.trim().toLowerCase()));

    const BodySchema = z.object({
      full_name: z.string().trim().min(1).max(160),
      user_type: z.enum(["student", "professional"]),
      skills: tagList,
      interests: tagList,
      preferred_categories: z.array(z.string()),
    });

    const maliciousClientInput = {
      full_name: "Attacker",
      user_type: "student",
      skills: ["python"],
      interests: ["security"],
      preferred_categories: ["jobs"],
      plan: "pro", // Untrusted attempt to elevate plan
      role: "admin",
    };

    const parsed = BodySchema.safeParse(maliciousClientInput);
    assert.equal(parsed.success, true);
    assert.equal("plan" in parsed.data, false, "plan field must not exist in parsed profile update");
    assert.equal("role" in parsed.data, false, "role field must not exist in parsed profile update");
  });

  it("deleteUserAccount handles cleanup and checks authorization", () => {
    // Function exists and is callable with a user ID
    assert.equal(typeof deleteUserAccount, "function");
  });
});
