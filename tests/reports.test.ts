import { describe, expect, it } from "vitest";
import { reportPeriodSchema } from "../src/reports.js";

describe("investor report periods", () => {
  it("accepts an ordered date range", () => {
    expect(reportPeriodSchema.parse({ from: "2026-11-01", to: "2026-11-30" })).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });

  it("rejects an inverted date range", () => {
    expect(() => reportPeriodSchema.parse({ from: "2026-12-01", to: "2026-11-30" })).toThrow();
  });
});
