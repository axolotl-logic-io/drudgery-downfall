import { execFile } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import type { EnvironmentModuleNode, HotUpdateOptions, Plugin } from "vite";
import { z } from "zod";
import {
  auditComponents,
  type ComponentAudit,
  type DoctorReport,
} from "./component-audit.ts";
import { declaredComponents, type SourceText } from "./component-source.ts";

// Storybook's component audit: serves the audit of the current source as
// audit-data.ts, and registers each of the site's components with
// component-registry.ts so the render tree panel can name them. The audit
// is redone when a source file changes.

const APP_ROOT = resolve(import.meta.dirname, "../..");
const AUDIT_DATA = resolve(import.meta.dirname, "audit-data.ts");
const REGISTRY = resolve(import.meta.dirname, "component-registry.ts");
const REACT_DOCTOR = resolve(APP_ROOT, "../../node_modules/.bin/react-doctor");
// The folders whose files can render or name a component.
const AUDITED_DIRECTORIES = ["src", "storybook"].map(
  (directory) => `${resolve(APP_ROOT, directory)}${sep}`,
);
const SOURCE_PREFIX = `${resolve(APP_ROOT, "src")}${sep}`;
const AUDITED_FILE = /\.(?:tsx?|mts)$/u;
const DECLARATION_SUFFIX = ".d.ts";
const TSX_SUFFIX = ".tsx";
// React Doctor's JSON report can run to several megabytes: allow 64 MiB.
const DOCTOR_OUTPUT_BYTES = 67_108_864;

const DOCTOR_JSON = z.object({
  diagnostics: z.array(
    z.object({
      filePath: z.string(),
      line: z.number(),
      rule: z.string(),
      message: z.string(),
    }),
  ),
});

const run = promisify(execFile);

function withoutQuery(id: string): string {
  const [file = ""] = id.split("?");
  return file;
}

function isAudited(file: string): boolean {
  return (
    AUDITED_FILE.test(file) &&
    !file.endsWith(DECLARATION_SUFFIX) &&
    AUDITED_DIRECTORIES.some((directory) => file.startsWith(directory))
  );
}

function appPath(file: string): string {
  return relative(APP_ROOT, file).split(sep).join("/");
}

async function auditedFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter(isAudited);
}

async function readSources(): Promise<SourceText[]> {
  const files = await Promise.all(AUDITED_DIRECTORIES.map(auditedFiles));
  return Promise.all(
    files.flat().map(
      async (file): Promise<SourceText> => ({
        path: appPath(file),
        text: await readFile(file, "utf8"),
      }),
    ),
  );
}

// Runs React Doctor as the lint task does. It caches its scan, so a run
// after the first takes a fraction of a second. Never rejects: a failed run
// is reported in the audit instead.
async function runDoctor(): Promise<DoctorReport> {
  try {
    const { stdout } = await run(
      REACT_DOCTOR,
      ["--yes", "--no-score", "--no-supply-chain", "--json", "--json-compact"],
      { cwd: APP_ROOT, maxBuffer: DOCTOR_OUTPUT_BYTES },
    );
    const report = DOCTOR_JSON.parse(JSON.parse(stdout));
    return {
      ran: true,
      diagnostics: report.diagnostics.map((diagnostic) => ({
        file: diagnostic.filePath,
        line: diagnostic.line,
        rule: diagnostic.rule,
        message: diagnostic.message,
      })),
    };
  } catch (error) {
    let reason = String(error);
    if (error instanceof Error) {
      reason = error.message;
    }
    return { ran: false, reason: `React Doctor did not run: ${reason}` };
  }
}

// The file's code followed by calls that register its components, or
// undefined if it declares none. Storybook compiles JSX before this plugin
// sees the code, so the components are found in `source`, the file as
// written; the compiled code keeps their top-level names.
function registrations(source: SourceText, code: string): string | undefined {
  const components = declaredComponents(source);
  if (components.length === 0) {
    return undefined;
  }
  return [
    code,
    `import { registerComponent as __registerComponent } from ${JSON.stringify(REGISTRY)};`,
    ...components.map(
      ({ name, id }) => `__registerComponent(${name}, ${JSON.stringify(id)});`,
    ),
  ].join("\n");
}

function componentAuditPlugin(): Plugin {
  let doctor: Promise<DoctorReport> | undefined;
  let audit: Promise<ComponentAudit> | undefined;

  async function makeAudit(): Promise<ComponentAudit> {
    doctor ??= runDoctor();
    const [sources, report] = await Promise.all([readSources(), doctor]);
    return auditComponents(sources, report);
  }

  return {
    name: "component-audit",
    enforce: "pre",
    buildStart(): void {
      // React Doctor takes most of a minute on a cold cache; start it now
      // rather than when a story first asks for the audit.
      doctor ??= runDoctor();
    },
    async load(id: string): Promise<string | undefined> {
      if (withoutQuery(id) !== AUDIT_DATA) {
        return undefined;
      }
      audit ??= makeAudit();
      return `const AUDIT = ${JSON.stringify(await audit)};\nexport { AUDIT };\n`;
    },
    async transform(
      code: string,
      id: string,
    ): Promise<{ code: string; map: null } | undefined> {
      const file = withoutQuery(id);
      if (!(file.startsWith(SOURCE_PREFIX) && file.endsWith(TSX_SUFFIX))) {
        return undefined;
      }
      const source: SourceText = {
        path: appPath(file),
        text: await readFile(file, "utf8"),
      };
      const registered = registrations(source, code);
      if (registered === undefined) {
        return undefined;
      }
      // The calls go after the original code, so its source map still holds.
      return { code: registered, map: null };
    },
    hotUpdate({
      file,
      modules,
      server,
    }: HotUpdateOptions): EnvironmentModuleNode[] | undefined {
      if (!isAudited(file)) {
        return undefined;
      }
      doctor = undefined;
      audit = undefined;
      // Storybook renders stories in Vite's client environment only.
      const graph = server.environments.client.moduleGraph;
      const auditModule = graph.getModuleById(AUDIT_DATA);
      if (auditModule === undefined) {
        return undefined;
      }
      graph.invalidateModule(auditModule);
      return [...modules, auditModule];
    },
  };
}

export { componentAuditPlugin };
