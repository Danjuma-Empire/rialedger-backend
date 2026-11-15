import { describe, expect, it } from "vitest";
import { checkSupabaseConnection, getSupabaseServerClient } from "../src/supabase.js";

describe("Supabase server boundary", () => {
  it("does not create a privileged client without server credentials", async () => {
    const originalUrl = process.env.SUPABASE_URL;
    const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(getSupabaseServerClient()).toBeNull();
    await expect(checkSupabaseConnection()).resolves.toEqual({ status: "not_configured" });
    if (originalUrl) process.env.SUPABASE_URL = originalUrl;
    if (originalKey) process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
  });
});
