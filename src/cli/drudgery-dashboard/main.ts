#!/usr/bin/env -S node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON
import { argv, env } from "node:process";
import { compileComponents } from "#src/cli/drudgery-dashboard/base/compile-components.ts";
import type * as Program from "#src/cli/drudgery-dashboard/features/analytics/program.tsx";

// React reads this when it loads. Without it, React uses its slower
// development build.
Reflect.set(env, "NODE_ENV", "production");
compileComponents();

const { runDashboard }: typeof Program = await import(
  "#src/cli/drudgery-dashboard/features/analytics/program.tsx"
);
await runDashboard(argv.slice(2));
