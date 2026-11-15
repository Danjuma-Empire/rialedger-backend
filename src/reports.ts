import { z } from "zod";

export const reportPeriodSchema = z.object({
  from: z.string().date(),
  to: z.string().date(),
}).refine((period) => period.from <= period.to, {
  message: "Report start date must be before or equal to end date",
  path: ["from"],
});

export type ReportPeriod = z.infer<typeof reportPeriodSchema>;

export interface PnlReportResponse {
  period: ReportPeriod;
  grossSalesKobo: string;
  discountsKobo: string;
  netRevenueKobo: string;
  cogsKobo: string;
  grossProfitKobo: string;
  opexKobo: string;
  netProfitKobo: string;
  unitsSold: string;
  grossMarginPercent: string;
}
