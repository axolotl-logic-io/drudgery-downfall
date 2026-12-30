#!/usr/bin/env -S node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON
import { argv, env } from "node:process";
import "#scripts/site-imports.mts";
import type * as Program from "@/cli/drudgery-dashboard/features/analytics/program.tsx";
import { compileComponents } from "./base/compile-components.ts";

// React reads this when it loads. Without it, React uses its slower
// development build.
Reflect.set(env, "NODE_ENV", "production");
compileComponents();

// Node resolves static imports before it runs any code, so imports that use @/
// have to wait until site-imports.mts has run.
const { runDashboard }: typeof Program = await import(
  "@/cli/drudgery-dashboard/features/analytics/program.tsx"
);
await runDashboard(argv.slice(2));
