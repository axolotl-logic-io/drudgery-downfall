import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";
import { readDatabaseUrlForTooling } from "#src/server/shared/env.ts";

// Load .env.local and friends the way Next.js does, from the current
// directory: mise runs drizzle-kit from the repository root.
loadEnvConfig(".");

export default defineConfig({
  dialect: "postgresql",
  // Every file in this folder defines tables, so keep tests elsewhere.
  schema: "./src/server/shared/db/tables",
  out: "./drizzle",
  dbCredentials: {
    url: readDatabaseUrlForTooling(),
  },
});
