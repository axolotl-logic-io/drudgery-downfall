#!/usr/bin/env -S node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON
import { argv } from "node:process";
import "../base/site-imports.mts";
import type * as Program from "@/cli/drudgery-ops/program.ts";

// Node resolves static imports before it runs any code, so imports that use @/
// have to wait until site-imports.mts has run.
const { runOps }: typeof Program = await import("@/cli/drudgery-ops/program.ts");
await runOps(argv.slice(2));
