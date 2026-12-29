#!/usr/bin/env -S node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON
import { argv } from "node:process";
import "#scripts/site-imports.mts";
import type * as Program from "@/cli/drudgery-simulation/program.ts";

// Node resolves static imports before it runs any code, so imports that use @/
// have to wait until site-imports.mts has run.
const { runSimulation }: typeof Program = await import(
  "@/cli/drudgery-simulation/program.ts"
);
await runSimulation(argv.slice(2));
