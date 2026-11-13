import { Decimal } from "decimal.js";

export type AllocationMode = "EQUAL_UNIT" | "VALUE_WEIGHTED";

export interface ProcurementLine {
  quantity: Decimal.Value;
  rawUnitCostKobo: Decimal.Value;
}

export interface SaleLine {
  quantity: Decimal.Value;
  unitSoldPriceKobo: Decimal.Value;
  unitCogsSnapshotKobo: Decimal.Value;
}

export interface InvestorReport {
  grossSalesKobo: Decimal;
  discountsKobo: Decimal;
  netRevenueKobo: Decimal;
  cogsKobo: Decimal;
  grossProfitKobo: Decimal;
  opexKobo: Decimal;
  netProfitKobo: Decimal;
  unitsSold: Decimal;
  grossMarginPercent: Decimal;
}

export function allocateLogistics(
  lines: ProcurementLine[],
  logisticsCostKobo: Decimal.Value,
  mode: AllocationMode,
): Decimal[] {
  const logistics = new Decimal(logisticsCostKobo);
  if (lines.length === 0 || logistics.isZero()) return lines.map(() => new Decimal(0));

  if (mode === "EQUAL_UNIT") {
    const totalUnits = lines.reduce((sum, line) => sum.plus(line.quantity), new Decimal(0));
    if (totalUnits.isZero()) throw new Error("Procurement quantity must be greater than zero");
    return lines.map((line) => logistics.div(totalUnits));
  }

  const totalValue = lines.reduce(
    (sum, line) => sum.plus(new Decimal(line.quantity).times(line.rawUnitCostKobo)),
    new Decimal(0),
  );
  if (totalValue.isZero()) throw new Error("Procurement value must be greater than zero");
  return lines.map((line) => logistics.times(new Decimal(line.rawUnitCostKobo)).div(totalValue));
}

export function calculateWac(
  existingQuantity: Decimal.Value,
  existingWacKobo: Decimal.Value,
  incomingQuantity: Decimal.Value,
  incomingLandedCostKobo: Decimal.Value,
): Decimal {
  const oldQuantity = new Decimal(existingQuantity);
  const newQuantity = new Decimal(incomingQuantity);
  const totalQuantity = oldQuantity.plus(newQuantity);
  if (totalQuantity.isZero()) return new Decimal(0);
  return oldQuantity.times(existingWacKobo).plus(newQuantity.times(incomingLandedCostKobo)).div(totalQuantity);
}

export function buildInvestorReport(
  sales: SaleLine[],
  opexKobo: Decimal.Value,
): InvestorReport {
  const grossSalesKobo = sales.reduce((sum, line) => sum.plus(new Decimal(line.quantity).times(line.unitSoldPriceKobo)), new Decimal(0));
  const cogsKobo = sales.reduce((sum, line) => sum.plus(new Decimal(line.quantity).times(line.unitCogsSnapshotKobo)), new Decimal(0));
  const unitsSold = sales.reduce((sum, line) => sum.plus(line.quantity), new Decimal(0));
  const grossProfitKobo = grossSalesKobo.minus(cogsKobo);
  const netProfitKobo = grossProfitKobo.minus(opexKobo);

  return {
    grossSalesKobo,
    discountsKobo: new Decimal(0),
    netRevenueKobo: grossSalesKobo,
    cogsKobo,
    grossProfitKobo,
    opexKobo: new Decimal(opexKobo),
    netProfitKobo,
    unitsSold,
    grossMarginPercent: grossSalesKobo.isZero() ? new Decimal(0) : grossProfitKobo.div(grossSalesKobo).times(100),
  };
}
