import { readFileSync } from "node:fs";
import { type LoadHookSync, registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { transformSync } from "oxc-transform-react";

const DASHBOARD_CODE = /\/src\/cli\/drudgery-dashboard\/.+\.tsx?$/u;

function load(
  ...[url, context, nextLoad]: Parameters<LoadHookSync>
): ReturnType<LoadHookSync> {
  if (!DASHBOARD_CODE.test(url)) {
    return nextLoad(url, context);
  }
  const path = fileURLToPath(url);
  const { code, errors } = transformSync(path, readFileSync(path, "utf8"), {
    lang: "tsx",
    sourceType: "module",
    reactCompiler: true,
  });
  const [problem] = errors;
  if (problem !== undefined) {
    throw new SyntaxError(`${path}: ${problem.message}`);
  }
  return { format: "module", source: code, shortCircuit: true };
}

/** Lets Node run the dashboard's components, which it can't read as they are. */
function compileComponents(): void {
  registerHooks({ load });
}

export { compileComponents };
