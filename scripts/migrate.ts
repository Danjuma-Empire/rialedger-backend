import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = path.resolve(__dirname, "../supabase/migrations");
const migrationFiles = ["001_initial_schema.sql", "002_report_functions.sql", "003_auth_bootstrap.sql"];

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required to run migrations");
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

await client.connect();
await client.query("begin");
try {
  await client.query("create table if not exists public.schema_migrations (version text primary key, applied_at timestamptz not null default now())");
  for (const migrationFile of migrationFiles) {
    const version = migrationFile.split("_")[0];
    const applied = await client.query("select 1 from public.schema_migrations where version = $1", [version]);
    if (applied.rowCount) {
      console.log(`${migrationFile} already applied`);
      continue;
    }
    const legacyExists = version === "001" && (await client.query("select to_regclass('public.profiles') is not null as exists")).rows[0].exists;
    const reportFunctionsExist = version === "002" && (await client.query("select exists (select 1 from pg_proc where proname = 'get_workspace_pnl') as exists")).rows[0].exists;
    if (legacyExists || reportFunctionsExist) {
      await client.query("insert into public.schema_migrations (version) values ($1)", [version]);
      console.log(`${migrationFile} detected as already applied`);
      continue;
    }
    process.stdout.write(`Applying ${migrationFile}... `);
    await client.query(await readFile(path.join(migrationsDirectory, migrationFile), "utf8"));
    await client.query("insert into public.schema_migrations (version) values ($1)", [version]);
    console.log("done");
  }
  await client.query("commit");
  console.log("All RIA Ledger migrations applied.");
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  await client.end();
}
