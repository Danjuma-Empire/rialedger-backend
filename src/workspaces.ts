import { z } from "zod";

export const createWorkspaceSchema = z.object({
  ownerId: z.string().uuid(),
  businessName: z.string().trim().min(2).max(120),
  industryCategory: z.enum(["FASHION_LUXURY", "AUTOMOTIVE", "OIL_GAS", "RETAIL", "OTHER"]),
  currencyCode: z.string().regex(/^[A-Z]{3}$/).default("NGN"),
  openingCapitalKobo: z.coerce.bigint().nonnegative().default(0n),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export function workspaceBootstrap(input: CreateWorkspaceInput) {
  return {
    workspace: {
      ownerId: input.ownerId,
      businessName: input.businessName,
      industryCategory: input.industryCategory,
      currencyCode: input.currencyCode,
    },
    openingCapital: input.openingCapitalKobo > 0n ? {
      entryType: "CAPITAL_IN" as const,
      category: "SEED_CAPITAL",
      amountKobo: input.openingCapitalKobo,
    } : null,
  };
}
