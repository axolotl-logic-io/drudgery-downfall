import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";
import { readDatabaseUrlForTooling } from "#src/server/shared/env.ts";

loadEnvConfig(".");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/shared/db/tables",
  out: "./drizzle",
  dbCredentials: {
    url: readDatabaseUrlForTooling(),
  },
});
