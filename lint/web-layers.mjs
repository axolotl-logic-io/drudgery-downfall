import { isBuiltin } from "node:module";
import { basename, isAbsolute, relative, resolve, sep } from "node:path";
import ts from "typescript";

const EXTENSIONS = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".mjs",
  ".cts",
  ".cjs",
];
const APP_ENTRY =
  /^(?:page|layout|template|default|loading|error|global-error|not-found|global-not-found|route|manifest|robots|sitemap|icon|apple-icon|opengraph-image|twitter-image)\.[cm]?[jt]sx?$/u;
const FEATURES = "components/features";
const UI = "components/ui";
const BROWSER_HELPERS = "shared/browser";
const COMPONENT_FILE = /\.[jt]sx$/u;
// Paths and themes name Next.js routes and load Next.js fonts.
const FRAMEWORK_SHARED = ["shared/paths", "shared/themes"];
// What each of the lower layers can import from. Any other shared module
// follows the general rule for shared/.
const RULE_SOURCES = [
  "data",
  "domain",
  "shared/constants",
  "shared/rules",
  "shared/text",
];
const LAYER_SOURCES = [
  ["copy", ["copy", ...RULE_SOURCES, "shared/format"]],
  ["data", ["data", "domain", "shared/constants"]],
  ["domain", ["domain", "shared/constants", "shared/text"]],
  ["shared/constants", ["domain", "shared/constants"]],
  ["shared/rules", RULE_SOURCES],
  ["shared/text", RULE_SOURCES],
];
const DEFAULT_SOURCE_ROOT = resolve(import.meta.dirname, "../apps/web/src");
const BROWSER_SETUP = "vitest.browser-setup.ts";
const POSTGRES_DRIVER = /^(?:pg|drizzle-orm\/node-postgres)(?:\/|$)/u;
const ROUTE_HANDLER = /^route\.[cm]?[jt]sx?$/u;
const JAVASCRIPT_EXTENSION = /\.jsx?$/u;
const UI_PACKAGE = /^(?:react(?:-dom)?|next)(?:\/|$)/u;
const STORAGE_PACKAGE = /^(?:pg|drizzle-orm)(?:\/|$)/u;
const SERVER_PACKAGE =
  /^(?:next\/(?:cache|headers|server)(?:\.js)?$|@vercel\/functions(?:\/|$))/u;
const WRITE_METHODS = new Set(["DELETE", "PATCH", "POST", "PUT"]);
const ERROR_ENTRY = /^(?:global-)?error\.[jt]sx?$/u;
// The entry points that Next.js loads from the source root.
const ROOT_ENTRY =
  /^(?:proxy|middleware|instrumentation|instrumentation-client)\.[cm]?[jt]sx?$/u;
const SERVER_ROOT_ENTRY =
  /^(?:proxy|middleware|instrumentation)\.[cm]?[jt]sx?$/u;

function inside(path, directory) {
  return path === directory || path.startsWith(`${directory}/`);
}

function relativeName(root, file) {
  return relative(root, file).split(sep).join("/");
}

function layer(path) {
  const [directory] = path.split("/");
  switch (directory) {
    case "actions":
    case "app":
    case "client":
    case "components":
    case "copy":
    case "data":
    case "domain":
    case "hooks":
    case "server":
    case "shared":
      return directory;
    default:
      if (ROOT_ENTRY.test(path)) {
        return "root";
      }
      return "outside";
  }
}

function directive(source, value) {
  for (const statement of source.statements) {
    if (
      !(
        ts.isExpressionStatement(statement) &&
        ts.isStringLiteral(statement.expression)
      )
    ) {
      return false;
    }
    if (statement.expression.text === value) {
      return true;
    }
  }
  return false;
}

function importUse(statement) {
  if (ts.isImportDeclaration(statement)) {
    const clause = statement.importClause;
    const bindings = clause?.namedBindings;
    if (clause?.isTypeOnly === true) {
      return { hasType: true, hasValue: false };
    }
    if (
      bindings !== undefined &&
      ts.isNamedImports(bindings) &&
      bindings.elements.length > 0
    ) {
      return {
        hasType: bindings.elements.some((binding) => binding.isTypeOnly),
        hasValue:
          clause.name !== undefined ||
          bindings.elements.some((binding) => !binding.isTypeOnly),
      };
    }
  } else if (statement.isTypeOnly) {
    return { hasType: true, hasValue: false };
  } else if (
    statement.exportClause !== undefined &&
    ts.isNamedExports(statement.exportClause) &&
    statement.exportClause.elements.length > 0
  ) {
    return {
      hasType: statement.exportClause.elements.some(
        (binding) => binding.isTypeOnly,
      ),
      hasValue: statement.exportClause.elements.some(
        (binding) => !binding.isTypeOnly,
      ),
    };
  }
  return { hasType: false, hasValue: true };
}

function vitestMethod(node) {
  if (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) &&
    ["vi", "vitest"].includes(node.expression.expression.text)
  ) {
    return node.expression.name.text;
  }
}

function edges(source, browserTest) {
  const imports = [];
  function add(node, use, reexport = false) {
    let specifier;
    if (node !== undefined && ts.isStringLiteralLike(node)) {
      specifier = node.text;
    }
    imports.push({ node: node ?? source, specifier, ...use, reexport });
  }
  function visitVitestCall(node, method) {
    const [argument, factory] = node.arguments;
    let target = argument;
    if (
      argument !== undefined &&
      ts.isCallExpression(argument) &&
      argument.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      [target] = argument.arguments;
    }
    const hoisted =
      ts.isExpressionStatement(node.parent) && node.parent.parent === source;
    const replacesModule =
      factory !== undefined &&
      (ts.isArrowFunction(factory) || ts.isFunctionExpression(factory)) &&
      factory.parameters.length === 0;
    // A typed mock's import() names its target. A partial or automatic mock
    // can load the original module, and a factory can import its own code.
    if (method === "importActual" || (method === "mock" && !replacesModule)) {
      add(target, { hasType: false, hasValue: true, actual: true });
    } else if (hoisted && (method === "mock" || method === "unmock")) {
      add(target, { hasType: false, hasValue: false, mock: method });
    }
    for (const parameter of node.arguments.slice(1)) {
      visit(parameter);
    }
  }
  function visit(node) {
    if (browserTest) {
      const method = vitestMethod(node);
      if (["mock", "unmock", "importActual"].includes(method)) {
        visitVitestCall(node, method);
        return;
      }
    }
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier !== undefined
    ) {
      add(node.moduleSpecifier, importUse(node), ts.isExportDeclaration(node));
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument)
    ) {
      add(node.argument.literal, { hasType: true, hasValue: false });
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      add(node.moduleReference.expression, {
        hasType: node.isTypeOnly,
        hasValue: !node.isTypeOnly,
      });
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require"))
    ) {
      add(node.arguments[0] ?? node, { hasType: false, hasValue: true });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return imports;
}

function serverPackage(specifier) {
  return (
    isBuiltin(specifier) ||
    specifier === "server-only" ||
    STORAGE_PACKAGE.test(specifier) ||
    SERVER_PACKAGE.test(specifier)
  );
}

function actionEntry(module) {
  return (
    module.layer === "actions" &&
    !inside(module.path, "actions/shared") &&
    module.action
  );
}

function writeHandler(module) {
  // Zotero completes its OAuth handshake with a browser redirect.
  if (module.path === "app/api/zotero/callback/route.ts") {
    return true;
  }
  if (module.layer !== "app" || !ROUTE_HANDLER.test(basename(module.path))) {
    return false;
  }
  return module.source.statements.some(
    (node) =>
      ts.isFunctionDeclaration(node) &&
      node.name !== undefined &&
      WRITE_METHODS.has(node.name.text) &&
      node.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
      ),
  );
}

function resolveEdge({ root, aliasRoot }, modules, module, edge) {
  const { specifier } = edge;
  if (specifier === undefined) {
    return;
  }
  let file;
  if (specifier.startsWith("@/")) {
    file = resolve(aliasRoot, specifier.slice(2));
  } else if (specifier.startsWith(".") || isAbsolute(specifier)) {
    file = resolve(root, module.path, "..", specifier);
  }
  if (file === undefined) {
    return;
  }
  const path = relativeName(root, file);
  const candidates = [path];
  if (JAVASCRIPT_EXTENSION.test(path)) {
    candidates.push(
      path.replace(JAVASCRIPT_EXTENSION, ".ts"),
      path.replace(JAVASCRIPT_EXTENSION, ".tsx"),
    );
  }
  for (const extension of EXTENSIONS) {
    candidates.push(`${path}${extension}`, `${path}/index${extension}`);
  }
  edge.target = candidates
    .map((name) => modules.get(name))
    .find((candidate) => candidate !== undefined);
  edge.path = edge.target?.path ?? path;
}

function scan(root, { aliasRoot = root, includes, browserTest = false } = {}) {
  const modules = new Map();
  for (const file of ts.sys.readDirectory(
    root,
    EXTENSIONS,
    undefined,
    includes,
  )) {
    const content = ts.sys.readFile(file);
    if (content === undefined) {
      throw new Error(`Could not read source module ${file}`);
    }
    const source = ts.createSourceFile(
      file,
      content,
      ts.ScriptTarget.Latest,
      true,
    );
    const path = relativeName(root, file);
    modules.set(path, {
      action: directive(source, "use server"),
      client: directive(source, "use client"),
      edges: edges(source, browserTest),
      layer: layer(path),
      path,
      source,
    });
  }
  for (const module of modules.values()) {
    for (const edge of module.edges) {
      resolveEdge({ root, aliasRoot }, modules, module, edge);
    }
  }
  return modules;
}

function reachable(modules, startsAt, stopsAt) {
  const graph = new Set();
  function visit(module) {
    if (graph.has(module) || stopsAt(module)) {
      return;
    }
    graph.add(module);
    for (const { target, hasValue } of module.edges) {
      if (target !== undefined && hasValue) {
        visit(target);
      }
    }
  }
  for (const module of modules.values()) {
    if (startsAt(module)) {
      visit(module);
    }
  }
  return graph;
}

function serverOnly(module) {
  return module.layer === "server" || SERVER_ROOT_ENTRY.test(module.path);
}

// Modules that only a browser can run. A Client Component also renders on the
// server, so a page can import it.
function browserOnly(module) {
  return (
    module.layer === "hooks" ||
    module.layer === "client" ||
    inside(module.path, BROWSER_HELPERS)
  );
}

function renderEntry(module) {
  return (
    (module.layer === "app" && !module.client && !writeHandler(module)) ||
    inside(module.path, "server/views")
  );
}

function readEntry(module) {
  return (
    renderEntry(module) ||
    inside(module.path, "server/reads") ||
    inside(module.path, "server/shared")
  );
}

function moduleProblems(module) {
  const problems = [];
  if (module.layer === "outside") {
    problems.push(
      "Move this module into app/, actions/, components/, copy/, data/, domain/, hooks/, server/, or shared/.",
    );
  }
  if (module.layer === "app" && !APP_ENTRY.test(basename(module.path))) {
    problems.push(
      "Move this implementation out of app/. Keep Next.js entry points and route assets here.",
    );
  }
  if (module.action && !actionEntry(module)) {
    problems.push(
      "Put module-level Server Actions in a feature directory under actions/.",
    );
  }
  if (
    module.layer === "actions" &&
    !inside(module.path, "actions/shared") &&
    !module.action
  ) {
    problems.push(
      'Declare a "use server" entry point here or move the helper into actions/shared/.',
    );
  }
  if (
    module.client &&
    module.layer === "app" &&
    !ERROR_ENTRY.test(basename(module.path))
  ) {
    problems.push(
      "Render a Client Component from this route instead of making the route a client entry point.",
    );
  }
  if (
    module.client &&
    ["actions", "copy", "data", "domain", "server", "shared"].includes(
      module.layer,
    )
  ) {
    problems.push("Move the client entry point to components/ or hooks/.");
  }
  return problems;
}

// Reusable components can use a hook unless it leads to a feature module.
function reachesFeature(module, visited = new Set()) {
  if (visited.has(module)) {
    return false;
  }
  visited.add(module);
  return module.edges.some(
    ({ target }) =>
      target !== undefined &&
      (inside(target.path, FEATURES) ||
        (["components", "hooks"].includes(target.layer) &&
          reachesFeature(target, visited))),
  );
}

function sharedProblem(from, edge) {
  const { path, specifier } = edge;
  const limited = LAYER_SOURCES.find(([directory]) =>
    inside(from.path, directory),
  );
  if (limited !== undefined) {
    const [directory, sources] = limited;
    if (path !== undefined && !sources.some((source) => inside(path, source))) {
      return `Modules in ${directory}/ can import only from ${sources.map((source) => `${source}/`).join(", ")}.`;
    }
  } else if (from.layer === "shared") {
    if (
      path !== undefined &&
      !["copy", "data", "domain", "shared"].some((source) =>
        inside(path, source),
      ) &&
      !inside(from.path, "shared/presentation")
    ) {
      return "Global shared modules can import only from copy/, data/, domain/, and shared/.";
    }
    if (
      path !== undefined &&
      inside(path, BROWSER_HELPERS) &&
      !inside(from.path, BROWSER_HELPERS)
    ) {
      return "Keep browser helpers out of shared modules that the server can load.";
    }
  } else {
    return;
  }
  if (
    ["data", "domain", "shared"].includes(from.layer) &&
    UI_PACKAGE.test(specifier) &&
    ![...FRAMEWORK_SHARED, "shared/presentation"].some((directory) =>
      inside(from.path, directory),
    )
  ) {
    return "Keep React and Next.js out of this module.";
  }
  if (serverPackage(specifier)) {
    return "This module must be safe in the browser and on the server.";
  }
}

function layerHelperProblem(from, to) {
  if (!["actions", "server"].includes(to.layer)) {
    return;
  }
  if (inside(to.path, `${to.layer}/shared`) && from.layer !== to.layer) {
    return `${to.layer}/shared/ is private to its layer.`;
  }
  if (
    inside(from.path, `${from.layer}/shared`) &&
    from.layer === to.layer &&
    !inside(to.path, `${from.layer}/shared`)
  ) {
    return "Layer shared helpers cannot import the feature modules that use them.";
  }
}

function componentProblem(from, to, edge) {
  if (
    inside(from.path, UI) &&
    (inside(to.path, FEATURES) || (to.layer === "hooks" && reachesFeature(to)))
  ) {
    return "Reusable components cannot import from components/features/, directly or through a hook.";
  }
  if (
    from.layer === "hooks" &&
    to.layer === "components" &&
    edge.hasValue &&
    COMPONENT_FILE.test(to.path)
  ) {
    return "Hooks can import types and plain helpers from components/, not components.";
  }
}

function edgeProblem(from, edge, browser, reading) {
  if (edge.specifier === undefined) {
    return "Use a literal module specifier so lint can verify the dependency boundary.";
  }
  const to = edge.target;
  if (
    from.layer !== "app" &&
    edge.path !== undefined &&
    inside(edge.path, "app")
  ) {
    return "Application modules cannot import from app/. Move the shared code to its owning layer.";
  }
  const shared = sharedProblem(from, edge);
  if (shared !== undefined) {
    return shared;
  }
  if (to !== undefined) {
    const problem =
      layerHelperProblem(from, to) ?? componentProblem(from, to, edge);
    if (problem !== undefined) {
      return problem;
    }
  }
  if (actionEntry(from) && edge.reexport) {
    return "Define the Server Action here. Keep helpers private to the action.";
  }
  if (browser) {
    if (to?.layer === "actions" && (!actionEntry(to) || edge.hasType)) {
      return "Client code can import callable Server Actions only. Put shared types in domain/.";
    }
    if (
      to?.layer === "server" ||
      (edge.hasValue &&
        ((edge.path !== undefined && SERVER_ROOT_ENTRY.test(edge.path)) ||
          serverPackage(edge.specifier)))
    ) {
      return "Client code must reach server-only operations through a Server Action.";
    }
  }
  const view = renderEntry(from);
  const operation = from.layer === "server" && !view;
  if (operation && to?.layer === "actions") {
    return "Server operations cannot import Server Actions. Call the feature operation directly.";
  }
  if (
    (from.layer === "actions" ||
      from.layer === "components" ||
      (from.layer === "app" && !from.client) ||
      view) &&
    (inside(edge.path ?? "", "server/infrastructure") ||
      STORAGE_PACKAGE.test(edge.specifier))
  ) {
    return "Routes, components, views, and actions use feature operations. Keep storage adapters behind the feature interface.";
  }
  if (
    (reading || from.layer === "components") &&
    inside(edge.path ?? "", "server/writes")
  ) {
    return "Rendering and reads cannot import server writes. Submit through an action or write handler.";
  }
  if (to === undefined) {
    return;
  }
  if (
    (from.layer === "actions" || operation) &&
    (to.client || to.layer === "components" || browserOnly(to))
  ) {
    return "Server operations cannot depend on components or browser code.";
  }
  const rendersOnServer =
    view || (from.layer === "components" && reading && !from.client);
  if (rendersOnServer && browserOnly(to) && !to.client) {
    return 'Render a "use client" entry point rather than importing a hook or browser helper.';
  }
}

function report(context, node, problem) {
  const source = node.getSourceFile();
  const start = source.getLineAndCharacterOfPosition(node.getStart());
  context.report({
    loc: { line: start.line + 1, column: start.character },
    messageId: "boundary",
    data: { problem },
  });
}

function webLayerRule(root = DEFAULT_SOURCE_ROOT) {
  let diagnostics;
  return {
    meta: {
      type: "problem",
      schema: [],
      messages: { boundary: "{{problem}}" },
    },
    create(context) {
      function checkProgram() {
        if (diagnostics === undefined) {
          const modules = scan(root);
          const browser = reachable(
            modules,
            (module) => module.client || browserOnly(module),
            (module) => module.layer === "actions" || serverOnly(module),
          );
          const reading = reachable(
            modules,
            readEntry,
            (module) =>
              module.client ||
              browserOnly(module) ||
              module.layer === "actions" ||
              writeHandler(module) ||
              inside(module.path, "server/writes"),
          );
          diagnostics = new Map();
          for (const module of modules.values()) {
            const violations = moduleProblems(module).map((problem) => ({
              node: module.source,
              problem,
            }));
            for (const edge of module.edges) {
              const violation = edgeProblem(
                module,
                edge,
                browser.has(module),
                reading.has(module),
              );
              if (violation !== undefined) {
                violations.push({ node: edge.node, problem: violation });
              }
            }
            diagnostics.set(module.path, violations);
          }
        }
        for (const { node, problem } of diagnostics.get(
          relativeName(root, context.filename),
        ) ?? []) {
          report(context, node, problem);
        }
      }
      return { "Program:exit": checkProgram };
    },
  };
}

function mockKey(edge) {
  return edge.path ?? edge.specifier;
}

function postgresImport(entry, setup) {
  const mocks = new Set();
  for (const module of new Set([setup, entry])) {
    for (const edge of module?.edges ?? []) {
      if (edge.mock === "mock" && mockKey(edge) !== undefined) {
        mocks.add(mockKey(edge));
      } else if (edge.mock === "unmock") {
        mocks.delete(mockKey(edge));
      }
    }
  }

  const visited = new Set();
  function visit(module) {
    if (visited.has(module)) {
      return;
    }
    visited.add(module);
    const imports = module.edges.filter(
      (edge) => edge.hasValue && (edge.actual || !mocks.has(mockKey(edge))),
    );
    for (const edge of imports) {
      if (POSTGRES_DRIVER.test(edge.specifier)) {
        return { node: edge.node, chain: [module.path, edge.specifier] };
      }
      if (edge.target !== undefined) {
        const problem = visit(edge.target);
        if (problem !== undefined) {
          return { node: edge.node, chain: [module.path, ...problem.chain] };
        }
      }
    }
  }
  return visit(entry);
}

function browserTestBoundaryRule(root = resolve(DEFAULT_SOURCE_ROOT, "..")) {
  let modules;
  return {
    meta: {
      type: "problem",
      schema: [],
      messages: { boundary: "{{problem}}" },
    },
    create(context) {
      return {
        "Program:exit"() {
          modules ??= scan(root, {
            aliasRoot: resolve(root, "src"),
            includes: ["src/**/*", "test/**/*", BROWSER_SETUP],
            browserTest: true,
          });
          const entry = modules.get(relativeName(root, context.filename));
          if (entry === undefined) {
            return;
          }
          const problem = postgresImport(entry, modules.get(BROWSER_SETUP));
          if (problem !== undefined) {
            report(
              context,
              problem.node,
              `Browser tests cannot load PostgreSQL. Mock the server module or exercise it in a server test. ${problem.chain.join(" -> ")}`,
            );
          }
        },
      };
    },
  };
}

export { browserTestBoundaryRule, webLayerRule };
