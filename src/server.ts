import "dotenv/config";
import Fastify from "fastify";
import { adminOverviewQuerySchema, assertSuperAdmin } from "./admin.js";
import { signInSchema } from "./auth.js";
import { cashbookEntrySchema } from "./cashbook.js";
import { customerSchema } from "./customers.js";
import { reportPeriodSchema } from "./reports.js";
import { checkSupabaseConnection, getSupabaseAuthClient } from "./supabase.js";
import { createWorkspaceSchema } from "./workspaces.js";

export function buildServer() {
  const server = Fastify({ logger: true });

  server.get("/api/health", async (_request, reply) => {
    const database = await checkSupabaseConnection();
    return reply.code(database.status === "error" ? 503 : 200).send({
      status: database.status === "error" ? "degraded" : "ok",
      services: { api: "ok", database },
    });
  });

  server.post("/api/auth/sign-in", async (request, reply) => {
    const parsed = signInSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(422).send({ error: "Invalid sign-in payload", issues: parsed.error.issues });
    }
    const authClient = getSupabaseAuthClient();
    if (!authClient) {
      return reply.code(503).send({ error: "Supabase Auth is not configured", code: "AUTH_NOT_CONFIGURED" });
    }
    const { data, error } = await authClient.auth.signInWithPassword(parsed.data);
    if (error) return reply.code(401).send({ error: error.message, code: "INVALID_CREDENTIALS" });
    return reply.send({ session: data.session, user: data.user });
  });

  server.get("/api/admin/overview", async (request, reply) => {
    try {
      assertSuperAdmin(request.headers["x-platform-role"] as string | undefined);
    } catch {
      return reply.code(403).send({ error: "SUPER_ADMIN access required" });
    }
    const parsed = adminOverviewQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid admin filter", issues: parsed.error.issues });
    }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }
    return reply.send({ filters: parsed.data, metrics: {}, businesses: [] });
  });

  server.get<{ Params: { workspaceId: string } }>("/api/workspaces/:workspaceId/reports/pnl", async (request, reply) => {
    const parsed = reportPeriodSchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid report period", issues: parsed.error.issues });
    }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }
    return reply.send({ workspaceId: request.params.workspaceId, period: parsed.data });
  });

  server.post<{ Params: { workspaceId: string } }>("/api/workspaces/:workspaceId/cashbook", async (request, reply) => {
    const parsed = cashbookEntrySchema.safeParse({
      ...(request.body as object),
      workspaceId: request.params.workspaceId,
    });
    if (!parsed.success) {
      return reply.code(422).send({ error: "Invalid cashbook entry", issues: parsed.error.issues });
    }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }
    return reply.code(201).send({ entry: parsed.data });
  });

  server.post<{ Params: { workspaceId: string } }>("/api/workspaces/:workspaceId/customers", async (request, reply) => {
    const parsed = customerSchema.safeParse({
      ...(request.body as object),
      workspaceId: request.params.workspaceId,
    });
    if (!parsed.success) {
      return reply.code(422).send({ error: "Invalid customer", issues: parsed.error.issues });
    }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }
    return reply.code(201).send({ customer: parsed.data });
  });

  server.post("/api/workspaces", async (request, reply) => {
    const parsed = createWorkspaceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(422).send({ error: "Invalid workspace", issues: parsed.error.issues });
    }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }
    return reply.code(201).send({ workspace: parsed.data });
  });

  return server;
}

if (process.env.NODE_ENV !== "test") {
  const server = buildServer();
  server.listen({ port: Number(process.env.PORT ?? 4000), host: "0.0.0.0" }).catch((error) => {
    server.log.error(error);
    process.exit(1);
  });
}
