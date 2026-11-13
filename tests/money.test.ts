import { describe, expect, it } from "vitest";
import { allocateLogistics, buildInvestorReport, calculateWac } from "../src/money.js";

 describe("RIA Ledger unit economics", () => {
  it("allocates logistics equally per purchased unit", () => {
    const allocation = allocateLogistics(
      [
        { quantity: 10, rawUnitCostKobo: 1000 },
        { quantity: 5, rawUnitCostKobo: 2000 },
      ],
      1500,
      "EQUAL_UNIT",
    );
    expect(allocation[0].toNumber()).toBe(100);
    expect(allocation[1].toNumber()).toBe(100);
  });

  it("allocates logistics by purchase value", () => {
    const allocation = allocateLogistics(
      [
        { quantity: 10, rawUnitCostKobo: 1000 },
        { quantity: 5, rawUnitCostKobo: 2000 },
      ],
      1500,
      "VALUE_WEIGHTED",
    );
    expect(allocation[0].toNumber()).toBe(750 / 10);
    expect(allocation[1].toNumber()).toBe(750 / 5);
  });

  it("recalculates weighted average cost", () => {
    expect(calculateWac(10, 1000, 5, 1600).toNumber()).toBeCloseTo(1200);
  });

  it("builds an investor report from immutable sale-time COGS", () => {
    const report = buildInvestorReport(
      [{ quantity: 2, unitSoldPriceKobo: 5000, unitCogsSnapshotKobo: 2000 }],
      1000,
    );
    expect(report.grossSalesKobo.toNumber()).toBe(10000);
    expect(report.cogsKobo.toNumber()).toBe(4000);
    expect(report.grossProfitKobo.toNumber()).toBe(6000);
    expect(report.netProfitKobo.toNumber()).toBe(5000);
    expect(report.unitsSold.toNumber()).toBe(2);
    expect(report.grossMarginPercent.toNumber()).toBe(60);
  });
});
