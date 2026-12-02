import { describe, expect, it } from "vitest";

import { shortName } from "@/lib/names";

describe("shortName", () => {
  it("keeps the first name and the last initial", () => {
    expect(shortName("Olivia Organiser")).toBe("Olivia O.");
    expect(shortName("Ana María de la Cruz")).toBe("Ana C.");
  });

  it("handles single names, extra spaces and lowercase", () => {
    expect(shortName("Cher")).toBe("Cher");
    expect(shortName("  rami   cherif ")).toBe("rami C.");
  });

  it("never returns an empty string", () => {
    expect(shortName("   ")).toBe("Someone");
  });
});
