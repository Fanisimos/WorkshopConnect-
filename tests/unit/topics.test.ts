import { describe, expect, it } from "vitest";

import { matchingTopics, topicFromQuery, topicKey } from "@/lib/topics";

describe("topicFromQuery", () => {
  it("tidies the topic and removes commas", () => {
    expect(topicFromQuery("  SQL   JOINs ")).toBe("SQL JOINs");
    expect(topicFromQuery("JOINs, GROUP BY")).toBe("JOINs GROUP BY");
  });

  it("rejects missing or non-string values and caps the length", () => {
    expect(topicFromQuery(undefined)).toBeNull();
    expect(topicFromQuery(["a", "b"])).toBeNull();
    expect(topicFromQuery("   ")).toBeNull();
    expect(topicFromQuery("x".repeat(200))).toHaveLength(80);
  });
});

describe("matchingTopics", () => {
  it("matches case- and space-insensitively and keeps the workshop's spelling", () => {
    const wanted = new Set([topicKey("sql  joins"), topicKey("Recursion")]);
    expect(matchingTopics(["SQL JOINs", "GROUP BY"], wanted)).toEqual(["SQL JOINs"]);
    expect(matchingTopics([], wanted)).toEqual([]);
  });
});
