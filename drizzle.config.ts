import { defineConfig } from "drizzle-kit";

// Local development pushes to the SQLite file. When DATABASE_URL points at Turso (libsql://...), push there instead.
const url = process.env.DATABASE_URL ?? "file:local.db";
const remote = url.startsWith("libsql://");

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  ...(remote
    ? { dialect: "turso" as const, dbCredentials: { url, authToken: process.env.DATABASE_AUTH_TOKEN } }
    : { dialect: "sqlite" as const, dbCredentials: { url } }),
});
