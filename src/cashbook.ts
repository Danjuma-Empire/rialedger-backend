import { z } from "zod";

export const cashbookEntrySchema = z.object({
  workspaceId: z.string().uuid(),
  entryDate: z.string().date(),
  entryType: z.enum(["CAPITAL_IN", "OWNER_DRAWING", "OPEX", "OTHER_INCOME"]),
  category: z.string().trim().min(2).max(80),
  amountKobo: z.coerce.bigint().positive(),
  paymentMethod: z.string().trim().min(2).max(40).default("BANK_TRANSFER"),
  notes: z.string().trim().max(500).optional(),
});

export type CashbookEntryInput = z.infer<typeof cashbookEntrySchema>;

export function classifyCashbookEntry(entry: CashbookEntryInput) {
  return {
    isRevenue: entry.entryType === "OTHER_INCOME",
    isEquity: entry.entryType === "CAPITAL_IN",
    isOwnerDrawing: entry.entryType === "OWNER_DRAWING",
    isOperatingExpense: entry.entryType === "OPEX",
  };
}
