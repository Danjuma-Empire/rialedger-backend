import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});

export type SignInInput = z.infer<typeof signInSchema>;

export type PlatformRole = "USER" | "SUPER_ADMIN";

export function canAccessAdmin(role: PlatformRole | null | undefined) {
  return role === "SUPER_ADMIN";
}

export function canManageWorkspace(role: "OWNER" | "MANAGER" | "STAFF") {
  return role === "OWNER" || role === "MANAGER";
}
