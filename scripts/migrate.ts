import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = path.resolve(__dirname, "../supabase/migrations");
const migrationFiles = ["001_initial_schema.sql", "002_report_functions.sql"];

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
  for (const migrationFile of migrationFiles) {
    process.stdout.write(`Applying ${migrationFile}... `);
    await client.query(await readFile(path.join(migrationsDirectory, migrationFile), "utf8"));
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
