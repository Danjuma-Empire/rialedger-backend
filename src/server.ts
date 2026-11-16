import "dotenv/config";
import Fastify from "fastify";
import { adminOverviewQuerySchema, assertSuperAdmin } from "./admin.js";
import { signInSchema } from "./auth.js";
import { cashbookEntrySchema } from "./cashbook.js";
import { customerSchema } from "./customers.js";
import { reportPeriodSchema } from "./reports.js";
import { checkSupabaseConnection, getSupabaseAuthClient, getSupabaseServerClient } from "./supabase.js";
import { createWorkspaceSchema, workspaceBootstrap } from "./workspaces.js";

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
    const client = getSupabaseServerClient();
    if (!client) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }

    const [
      { count: userCount },
      { count: wsCount },
      { count: orderCount },
      { data: wsList },
    ] = await Promise.all([
      client.from("profiles").select("*", { count: "exact", head: true }),
      client.from("workspaces").select("*", { count: "exact", head: true }),
      client.from("sales_orders").select("*", { count: "exact", head: true }),
      client
        .from("workspaces")
        .select("id, business_name, industry_category, is_active, created_at, profiles:owner_id(full_name, email)")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    interface RawWorkspaceRow {
      id: string;
      business_name: string;
      industry_category: string;
      is_active: boolean;
      created_at: string;
      profiles?: { full_name?: string; email?: string } | null;
    }

    let businesses = ((wsList ?? []) as unknown as RawWorkspaceRow[]).map((w) => ({
      id: w.id,
      name: w.business_name,
      owner: w.profiles?.full_name ?? w.profiles?.email ?? "Unknown",
      industry: w.industry_category,
      orders: "—",
      joined: w.created_at ? w.created_at.slice(0, 10) : "—",
      status: w.is_active ? "Active" : "Suspended",
    }));

    if (parsed.data.search) {
      const q = parsed.data.search.toLowerCase();
      businesses = businesses.filter((b) =>
        b.name.toLowerCase().includes(q) || b.owner.toLowerCase().includes(q)
      );
    }

    if (parsed.data.status) {
      const s = parsed.data.status === "ACTIVE" ? "Active" : "Suspended";
      businesses = businesses.filter((b) => b.status === s);
    }

    return reply.send({
      filters: parsed.data,
      metrics: {
        registeredUsers: userCount ?? 0,
        activeBusinesses: wsCount ?? 0,
        transactionsLogged: orderCount ?? 0,
        systemHealth: "Connected",
      },
      businesses,
    });
  });

  server.get<{ Params: { workspaceId: string } }>("/api/workspaces/:workspaceId/reports/pnl", async (request, reply) => {
    const parsed = reportPeriodSchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid report period", issues: parsed.error.issues });
    }
    const client = getSupabaseServerClient();
    if (!client) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }

    const { data: pnl, error: pnlError } = await client.rpc("get_workspace_pnl", {
      target_workspace: request.params.workspaceId,
      period_start: parsed.data.from,
      period_end: parsed.data.to,
    });

    if (pnlError) {
      return reply.code(500).send({ error: pnlError.message });
    }

    return reply.send({
      workspaceId: request.params.workspaceId,
      period: parsed.data,
      pnl: pnl?.[0] ?? null,
    });
  });

  server.post<{ Params: { workspaceId: string } }>("/api/workspaces/:workspaceId/cashbook", async (request, reply) => {
    const parsed = cashbookEntrySchema.safeParse({
      ...(request.body as object),
      workspaceId: request.params.workspaceId,
    });
    if (!parsed.success) {
      return reply.code(422).send({ error: "Invalid cashbook entry", issues: parsed.error.issues });
    }
    const client = getSupabaseServerClient();
    if (!client) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }

    const { data: entry, error: entryError } = await client
      .from("cashbook_entries")
      .insert({
        workspace_id: parsed.data.workspaceId,
        entry_date: parsed.data.entryDate,
        entry_type: parsed.data.entryType,
        category: parsed.data.category,
        amount: Number(parsed.data.amountKobo),
        payment_method: parsed.data.paymentMethod,
        notes: parsed.data.notes ?? null,
      })
      .select("id, workspace_id, entry_date, entry_type, category, amount, payment_method, notes, created_at")
      .single();

    if (entryError || !entry) {
      return reply.code(500).send({ error: entryError?.message ?? "Failed to create cashbook entry" });
    }

    return reply.code(201).send({ entry });
  });

  server.post<{ Params: { workspaceId: string } }>("/api/workspaces/:workspaceId/customers", async (request, reply) => {
    const parsed = customerSchema.safeParse({
      ...(request.body as object),
      workspaceId: request.params.workspaceId,
    });
    if (!parsed.success) {
      return reply.code(422).send({ error: "Invalid customer", issues: parsed.error.issues });
    }
    const client = getSupabaseServerClient();
    if (!client) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }

    const { data: customer, error: custError } = await client
      .from("customers")
      .insert({
        workspace_id: parsed.data.workspaceId,
        full_name: parsed.data.fullName,
        phone: parsed.data.phone ?? null,
        handle_or_email: parsed.data.handleOrEmail ?? null,
        notes: parsed.data.notes ?? null,
      })
      .select("id, workspace_id, full_name, phone, handle_or_email, notes, created_at")
      .single();

    if (custError || !customer) {
      return reply.code(500).send({ error: custError?.message ?? "Failed to create customer" });
    }

    return reply.code(201).send({ customer });
  });

  server.post("/api/workspaces", async (request, reply) => {
    const parsed = createWorkspaceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(422).send({ error: "Invalid workspace", issues: parsed.error.issues });
    }
    const client = getSupabaseServerClient();
    if (!client) {
      return reply.code(503).send({ error: "Supabase is not configured", code: "DATABASE_NOT_CONFIGURED" });
    }

    const bootstrap = workspaceBootstrap(parsed.data);

    const { data: ws, error: wsError } = await client
      .from("workspaces")
      .insert({
        owner_id: bootstrap.workspace.ownerId,
        business_name: bootstrap.workspace.businessName,
        industry_category: bootstrap.workspace.industryCategory,
        currency_code: bootstrap.workspace.currencyCode,
      })
      .select("id, owner_id, business_name, industry_category, currency_code, is_active, created_at")
      .single();

    if (wsError || !ws) {
      return reply.code(500).send({ error: wsError?.message ?? "Failed to create workspace" });
    }

    await client.from("workspace_members").insert({
      workspace_id: ws.id,
      user_id: bootstrap.workspace.ownerId,
      role: "OWNER",
    });

    if (bootstrap.openingCapital) {
      await client.from("cashbook_entries").insert({
        workspace_id: ws.id,
        entry_date: new Date().toISOString().slice(0, 10),
        entry_type: bootstrap.openingCapital.entryType,
        category: bootstrap.openingCapital.category,
        amount: Number(bootstrap.openingCapital.amountKobo),
        payment_method: "BANK_TRANSFER",
      });
    }

    return reply.code(201).send({ workspace: ws });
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
