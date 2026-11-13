import { z } from "zod";

export const adminOverviewQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
});

export function assertSuperAdmin(role: string | null | undefined) {
  if (role !== "SUPER_ADMIN") {
    throw new Error("SUPER_ADMIN_REQUIRED");
  }
}
