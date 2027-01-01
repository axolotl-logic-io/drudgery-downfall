#!/usr/bin/env -S node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON
import { argv } from "node:process";
import "../../src/cli/base/site-imports.mts";
import type * as Program from "./program.ts";

// Node resolves static imports before it runs any code, so imports that use @/
// have to wait until site-imports.mts has run.
const { measureWebVitals }: typeof Program = await import("./program.ts");
await measureWebVitals(argv.slice(2));
