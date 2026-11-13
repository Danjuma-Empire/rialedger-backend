import { describe, expect, it } from "vitest";
import { cashbookEntrySchema, classifyCashbookEntry } from "../src/cashbook.js";

const baseEntry = {
  workspaceId: "11111111-1111-4111-8111-111111111111",
  entryDate: "2026-11-13",
  category: "Packaging",
  amountKobo: "450000",
  paymentMethod: "BANK_TRANSFER",
};

describe("cashbook classification", () => {
  it("keeps capital injections out of revenue", () => {
    const entry = cashbookEntrySchema.parse({ ...baseEntry, entryType: "CAPITAL_IN" });
    expect(classifyCashbookEntry(entry)).toEqual({ isRevenue: false, isEquity: true, isOwnerDrawing: false, isOperatingExpense: false });
  });

  it("classifies OPEX separately", () => {
    const entry = cashbookEntrySchema.parse({ ...baseEntry, entryType: "OPEX" });
    expect(classifyCashbookEntry(entry).isOperatingExpense).toBe(true);
    expect(entry.amountKobo).toBe(450000n);
  });

  it("rejects non-positive money", () => {
    expect(() => cashbookEntrySchema.parse({ ...baseEntry, entryType: "OPEX", amountKobo: "0" })).toThrow();
  });
});
