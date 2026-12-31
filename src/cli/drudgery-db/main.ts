#!/usr/bin/env -S node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON
import { argv } from "node:process";
import "../base/site-imports.mts";
import type * as Program from "@/cli/drudgery-db/program.ts";

// Node resolves static imports before it runs any code, so imports that use @/
// have to wait until site-imports.mts has run.
const { runDatabaseProgram }: typeof Program = await import("@/cli/drudgery-db/program.ts");
await runDatabaseProgram(argv.slice(2));
