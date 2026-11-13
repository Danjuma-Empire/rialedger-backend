import Fastify from "fastify";

export function buildServer() {
  const server = Fastify({ logger: true });

  server.get("/api/health", async () => ({
    status: "ok",
    services: {
      api: "ok",
      database: process.env.DATABASE_URL ? "configured" : "not_configured",
    },
  }));

  return server;
}

if (process.env.NODE_ENV !== "test") {
  const server = buildServer();
  server.listen({ port: Number(process.env.PORT ?? 4000), host: "0.0.0.0" }).catch((error) => {
    server.log.error(error);
    process.exit(1);
  });
}
