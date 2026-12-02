import { describe, expect, it } from "vitest";

import { checkInPathFromScan } from "@/features/attendance/scan";

const hosts = ["workshopconnectbravo11.netlify.app", "localhost:3000"];
const token = "98a94cc4-8c38-4b87-953a-a7a80bfbb02b";

describe("checkInPathFromScan", () => {
  it("accepts our own check-in links and returns a path on this site", () => {
    expect(checkInPathFromScan(`https://workshopconnectbravo11.netlify.app/check-in/${token}`, hosts)).toBe(`/check-in/${token}`);
    expect(checkInPathFromScan(`  http://localhost:3000/check-in/${token.toUpperCase()}/ `, hosts)).toBe(`/check-in/${token}`);
  });

  it("ignores query strings and fragments", () => {
    expect(checkInPathFromScan(`https://workshopconnectbravo11.netlify.app/check-in/${token}?utm=x#y`, hosts)).toBe(`/check-in/${token}`);
  });

  it("rejects other websites, even with the same path", () => {
    expect(checkInPathFromScan(`https://evil.example/check-in/${token}`, hosts)).toBeNull();
    expect(checkInPathFromScan(`https://workshopconnectbravo11.netlify.app.evil.example/check-in/${token}`, hosts)).toBeNull();
  });

  it("rejects other pages, bad tokens, other schemes and plain text", () => {
    expect(checkInPathFromScan("https://workshopconnectbravo11.netlify.app/organiser", hosts)).toBeNull();
    expect(checkInPathFromScan("https://workshopconnectbravo11.netlify.app/check-in/not-a-token", hosts)).toBeNull();
    expect(checkInPathFromScan(`javascript:alert(1)//check-in/${token}`, hosts)).toBeNull();
    expect(checkInPathFromScan("Hello there", hosts)).toBeNull();
    expect(checkInPathFromScan("", hosts)).toBeNull();
  });
});
