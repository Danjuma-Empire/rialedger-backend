import { describe, expect, it } from "vitest";
import { canAccessAdmin, canManageWorkspace, signInSchema } from "../src/auth.js";

describe("RIA Ledger access rules", () => {
  it("requires a valid email and strong password shape", () => {
    expect(() => signInSchema.parse({ email: "owner@example.com", password: "secure-pass" })).not.toThrow();
    expect(() => signInSchema.parse({ email: "bad", password: "short" })).toThrow();
  });

  it("limits the platform admin console to SUPER_ADMIN", () => {
    expect(canAccessAdmin("SUPER_ADMIN")).toBe(true);
    expect(canAccessAdmin("USER")).toBe(false);
    expect(canAccessAdmin(null)).toBe(false);
  });

  it("limits workspace mutations to owners and managers", () => {
    expect(canManageWorkspace("OWNER")).toBe(true);
    expect(canManageWorkspace("MANAGER")).toBe(true);
    expect(canManageWorkspace("STAFF")).toBe(false);
  });
});
