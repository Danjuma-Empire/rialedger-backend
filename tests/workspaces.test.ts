import { describe, expect, it } from "vitest";
import { createWorkspaceSchema, workspaceBootstrap } from "../src/workspaces.js";

const ownerId = "11111111-1111-4111-8111-111111111111";

describe("workspace onboarding", () => {
  it("creates a workspace and keeps opening capital as equity", () => {
    const input = createWorkspaceSchema.parse({ ownerId, businessName: "RIA Luxe", industryCategory: "FASHION_LUXURY", openingCapitalKobo: "250000000" });
    const bootstrap = workspaceBootstrap(input);
    expect(bootstrap.workspace.currencyCode).toBe("NGN");
    expect(bootstrap.openingCapital?.entryType).toBe("CAPITAL_IN");
    expect(bootstrap.openingCapital?.amountKobo).toBe(250000000n);
  });

  it("defaults an empty opening capital to no cashbook row", () => {
    const input = createWorkspaceSchema.parse({ ownerId, businessName: "RIA Motors", industryCategory: "AUTOMOTIVE" });
    expect(workspaceBootstrap(input).openingCapital).toBeNull();
  });

  it("rejects an invalid currency code", () => {
    expect(() => createWorkspaceSchema.parse({ ownerId, businessName: "RIA", industryCategory: "OTHER", currencyCode: "naira" })).toThrow();
  });
});
