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
const DEFAULT_SOURCE_ROOT = resolve(import.meta.dirname, "../apps/web/src");
const ROUTE_HANDLER = /^route\.[cm]?[jt]sx?$/u;
const JAVASCRIPT_EXTENSION = /\.jsx?$/u;
const UI_PACKAGE = /^(?:react(?:-dom)?|next)(?:\/|$)/u;
const STORAGE_PACKAGE = /^(?:pg|drizzle-orm)(?:\/|$)/u;
const SERVER_PACKAGE =
  /^(?:next\/(?:cache|headers|server)(?:\.js)?$|@vercel\/functions(?:\/|$))/u;
const WRITE_METHODS = new Set(["DELETE", "PATCH", "POST", "PUT"]);
const ERROR_ENTRY = /^(?:global-)?error\.[jt]sx?$/u;
const LEGACY_SERVER =
  /^(?:db\/|env\.ts$|proxy\.ts$|auth\/current-user\.ts$|email\/|release-(?:maintenance|state)\.ts$)/u;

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
    case "server":
    case "shared":
      return directory;
    default:
      return "legacy";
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

function edges(source) {
  const imports = [];
  function add(node, use, reexport = false) {
    let specifier;
    if (node !== undefined && ts.isStringLiteralLike(node)) {
      specifier = node.text;
    }
    imports.push({ node: node ?? source, specifier, ...use, reexport });
  }
  function visit(node) {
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

function resolveEdge(root, modules, module, edge) {
  const { specifier } = edge;
  if (specifier === undefined) {
    return;
  }
  let file;
  if (specifier.startsWith("@/")) {
    file = resolve(root, specifier.slice(2));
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

function scan(root) {
  const modules = new Map();
  for (const file of ts.sys.readDirectory(root, EXTENSIONS)) {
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
      edges: edges(source),
      layer: layer(path),
      path,
      source,
    });
  }
  for (const module of modules.values()) {
    for (const edge of module.edges) {
      resolveEdge(root, modules, module, edge);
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
  return module.layer === "server" || LEGACY_SERVER.test(module.path);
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
  if (module.client && ["actions", "server", "shared"].includes(module.layer)) {
    problems.push("Move the client entry point to client/.");
  }
  return problems;
}

function sharedProblem(from, to, edge) {
  if (from.layer === "shared") {
    if (edge.path !== undefined && !inside(edge.path, "shared")) {
      return "Global shared modules can import only from shared/.";
    }
    if (
      !inside(from.path, "shared/presentation") &&
      ((to !== undefined && inside(to.path, "shared/presentation")) ||
        UI_PACKAGE.test(edge.specifier))
    ) {
      return "Keep React, Next.js, and presentation dependencies out of shared domain and contracts.";
    }
    if (serverPackage(edge.specifier)) {
      return "Global shared modules must be safe in the browser and on the server.";
    }
  }
  if (to === undefined) {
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
  const shared = sharedProblem(from, to, edge);
  if (shared !== undefined) {
    return shared;
  }
  if (actionEntry(from) && edge.reexport) {
    return "Define the Server Action here. Keep helpers private to the action.";
  }
  if (browser) {
    if (to?.layer === "actions" && (!actionEntry(to) || edge.hasType)) {
      return "Client code can import callable Server Actions only. Put shared types in shared/contracts/.";
    }
    if (
      to?.layer === "server" ||
      (edge.hasValue &&
        ((edge.path !== undefined && LEGACY_SERVER.test(edge.path)) ||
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
      (from.layer === "app" && !from.client) ||
      view) &&
    (inside(edge.path ?? "", "db") ||
      inside(edge.path ?? "", "server/infrastructure") ||
      STORAGE_PACKAGE.test(edge.specifier))
  ) {
    return "Routes, views, and actions use feature operations. Keep storage adapters behind the feature interface.";
  }
  if (reading && inside(edge.path ?? "", "server/writes")) {
    return "Rendering and reads cannot import server writes. Submit through an action or write handler.";
  }
  if (
    (from.layer === "actions" || operation) &&
    (to?.client === true || to?.layer === "client")
  ) {
    return "Server operations cannot depend on client code.";
  }
  if (view && to?.layer === "client" && !to.client) {
    return 'Render a "use client" entry point rather than importing a client helper.';
  }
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
            (module) => module.client || module.layer === "client",
            (module) => module.layer === "actions" || serverOnly(module),
          );
          const reading = reachable(
            modules,
            readEntry,
            (module) =>
              module.client ||
              module.layer === "client" ||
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
          const source = node.getSourceFile();
          const start = source.getLineAndCharacterOfPosition(node.getStart());
          context.report({
            loc: { line: start.line + 1, column: start.character },
            messageId: "boundary",
            data: { problem },
          });
        }
      }
      return { "Program:exit": checkProgram };
    },
  };
}

export { webLayerRule };
