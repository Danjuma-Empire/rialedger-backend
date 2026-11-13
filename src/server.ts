import Fastify from "fastify";
import { signInSchema } from "./auth.js";
import { cashbookEntrySchema } from "./cashbook.js";
import { createWorkspaceSchema } from "./workspaces.js";

export function buildServer() {
  const server = Fastify({ logger: true });

  server.get("/api/health", async () => ({
    status: "ok",
    services: {
      api: "ok",
      database: process.env.DATABASE_URL ? "configured" : "not_configured",
    },
  }));

  server.post("/api/auth/sign-in", async (request, reply) => {
    const parsed = signInSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(422).send({ error: "Invalid sign-in payload", issues: parsed.error.issues });
    }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
      return reply.code(503).send({ error: "Supabase Auth is not configured", code: "AUTH_NOT_CONFIGURED" });
    }
    return reply.code(501).send({ error: "Supabase Auth adapter pending configuration" });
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
