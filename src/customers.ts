import { z } from "zod";

export const customerSchema = z.object({
  workspaceId: z.string().uuid(),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional(),
  handleOrEmail: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

export type CustomerInput = z.infer<typeof customerSchema>;
