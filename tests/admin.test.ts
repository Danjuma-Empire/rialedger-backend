import { describe, expect, it } from "vitest";
import { adminOverviewQuerySchema, assertSuperAdmin } from "../src/admin.js";

describe("platform admin boundary", () => {
  it("rejects non-super-admin access", () => {
    expect(() => assertSuperAdmin("USER")).toThrow("SUPER_ADMIN_REQUIRED");
    expect(() => assertSuperAdmin(undefined)).toThrow("SUPER_ADMIN_REQUIRED");
  });

  it("accepts controlled directory filters", () => {
    expect(adminOverviewQuerySchema.parse({ search: "RIA", status: "ACTIVE" })).toEqual({ search: "RIA", status: "ACTIVE" });
  });
});
