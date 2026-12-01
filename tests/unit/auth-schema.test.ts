import { describe, expect, it } from "vitest";

import { forgotPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema } from "@/features/auth/schema";

describe("signUpSchema", () => {
  const valid = { fullName: "Sam Patel", email: "Sam.Patel@Example.ac.uk ", password: "correct-horse" };

  it("accepts valid input and normalises the email", () => {
    const result = signUpSchema.parse(valid);
    expect(result.email).toBe("sam.patel@example.ac.uk");
    expect(result.fullName).toBe("Sam Patel");
  });

  it("ignores any role field a client tries to send", () => {
    const result = signUpSchema.parse({ ...valid, role: "organiser" });
    expect(result).not.toHaveProperty("role");
  });

  it.each([
    ["blank name", { ...valid, fullName: "   " }, "fullName"],
    ["invalid email", { ...valid, email: "not-an-email" }, "email"],
    ["short password", { ...valid, password: "1234567" }, "password"],
    ["overlong name", { ...valid, fullName: "x".repeat(101) }, "fullName"],
  ])("rejects %s", (_label, input, field) => {
    const result = signUpSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path[0]).toBe(field);
  });
});

describe("signInSchema", () => {
  it("requires a password", () => {
    expect(signInSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});

describe("password reset schemas", () => {
  it("normalises the email for a reset request", () => {
    expect(forgotPasswordSchema.parse({ email: " Sam@Example.ac.uk " }).email).toBe("sam@example.ac.uk");
  });

  it("rejects an invalid reset email", () => {
    expect(forgotPasswordSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
  });

  it("accepts a new password typed twice", () => {
    expect(resetPasswordSchema.safeParse({ password: "new-password-1", confirmPassword: "new-password-1" }).success).toBe(true);
  });

  it("flags mismatched passwords on the confirm field", () => {
    const result = resetPasswordSchema.safeParse({ password: "new-password-1", confirmPassword: "new-password-2" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });

  it("applies the same length rule as sign-up", () => {
    expect(resetPasswordSchema.safeParse({ password: "short", confirmPassword: "short" }).success).toBe(false);
  });
});
