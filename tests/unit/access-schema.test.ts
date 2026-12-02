import { describe, expect, it } from "vitest";

import { accessRequestSchema } from "@/features/access/schema";

describe("accessRequestSchema", () => {
  it("accepts a reason and trims it", () => {
    const r = accessRequestSchema.safeParse({ reason: "  Lecturer, I run the SQL drop-in  " });
    expect(r.success && r.data.reason).toBe("Lecturer, I run the SQL drop-in");
  });

  it("rejects reasons that are too short or too long", () => {
    expect(accessRequestSchema.safeParse({ reason: "staff" }).success).toBe(false);
    expect(accessRequestSchema.safeParse({ reason: "x".repeat(501) }).success).toBe(false);
  });
});
