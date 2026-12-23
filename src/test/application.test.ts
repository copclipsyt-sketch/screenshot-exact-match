import { describe, expect, it } from "vitest";

import { applicationSchema } from "@/site/application";

const valid = {
  name: "Asha",
  email: "asha@example.com",
  topic: "Security Researcher",
  message: "I test web applications and would like to help.",
};

describe("application form rules", () => {
  it("accepts an application for a listed role", () => {
    expect(applicationSchema.safeParse(valid).success).toBe(true);
    expect(applicationSchema.safeParse({ ...valid, topic: "General" }).success).toBe(true);
  });

  it("rejects an unlisted role, a bad email and an empty message", () => {
    expect(applicationSchema.safeParse({ ...valid, topic: "Chief Wizard" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...valid, message: "   " }).success).toBe(false);
  });
});
