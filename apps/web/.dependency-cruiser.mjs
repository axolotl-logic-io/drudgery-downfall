// The import boundaries between the folders of src/. `mise run lint` checks
// them with dependency-cruiser, which matches paths by regular expression.
//
// dependency-cruiser doesn't read "use client" or "use server", so these rules
// go by folder. They can't tell whether a component runs in the browser, or
// that an actions/ module declares a Server Action.

const LAYERS =
  "^src/(actions|app|components|copy|data|domain|hooks|server|shared)/";
// The entry points that Next.js loads from the source root.
const ROOT_ENTRY =
  "^src/(proxy|middleware|instrumentation|instrumentation-client)[.]ts$";
const APP_ENTRY =
  "/(page|layout|template|default|loading|error|global-error|not-found|global-not-found|route|manifest|robots|sitemap|icon|apple-icon|opengraph-image|twitter-image)[.][jt]sx?$";
const APP_CODE = "^src/app/.*[.][cm]?[jt]sx?$";
const ERROR_ENTRY = "/(global-)?error[.]tsx$";

const BROWSER_CODE = "^src/(hooks|shared/browser)/";
const STORAGE = "(^|node_modules/)(@types/)?(pg|drizzle-orm)(/|$)";
const UI_FRAMEWORK = "(^|node_modules/)(@types/)?(react|react-dom|next)(/|$)";
const SERVER_PACKAGE =
  "(^|node_modules/)(server-only|@vercel/functions|next/(cache|headers|server)([.]js|$))";

// Modules in folder can import from the source folders only.
function onlyFrom(folder, sources) {
  const sourceFolders = sources.map((source) => `${source}/`).join(", ");
  return {
    name: `${folder.replaceAll("/", "-")}-sources`,
    comment: `Modules in ${folder}/ can import only from ${sourceFolders}.`,
    severity: "error",
    from: { path: `^src/${folder}/` },
    to: { path: "^src/", pathNot: `^src/(${sources.join("|")})/` },
  };
}

const RULE_SOURCES = [
  "data",
  "domain",
  "shared/constants",
  "shared/rules",
  "shared/text",
];
const LAYER_COMMENT =
  "Move this module into app/, actions/, components/, copy/, data/, domain/, hooks/, server/, or shared/.";
const APP_COMMENT =
  "Move this implementation out of app/. Keep Next.js entry points and route assets here.";

export default {
  forbidden: [
    // Where modules live. A module is found by its imports, by the modules
    // that import it, or by having neither.
    {
      name: "outside-layers",
      comment: LAYER_COMMENT,
      severity: "error",
      from: { path: "^src/", pathNot: [LAYERS, ROOT_ENTRY] },
      to: {},
    },
    {
      name: "outside-layers-imported",
      comment: LAYER_COMMENT,
      severity: "error",
      from: {},
      to: { path: "^src/", pathNot: [LAYERS, ROOT_ENTRY] },
    },
    {
      name: "outside-layers-orphan",
      comment: LAYER_COMMENT,
      severity: "error",
      from: { orphan: true, path: "^src/", pathNot: [LAYERS, ROOT_ENTRY] },
      to: {},
    },
    {
      name: "app-entries-only",
      comment: APP_COMMENT,
      severity: "error",
      from: { path: APP_CODE, pathNot: APP_ENTRY },
      to: {},
    },
    {
      name: "app-entries-only-imported",
      comment: APP_COMMENT,
      severity: "error",
      from: {},
      to: { path: APP_CODE, pathNot: APP_ENTRY },
    },
    {
      name: "app-entries-only-orphan",
      comment: APP_COMMENT,
      severity: "error",
      from: { orphan: true, path: APP_CODE, pathNot: APP_ENTRY },
      to: {},
    },
    {
      name: "app-is-the-top",
      comment:
        "Application modules cannot import from app/. Move the shared code to its owning layer.",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/app/" },
      to: { path: "^src/app/" },
    },

    // The lower layers, which the browser and the server both load.
    onlyFrom("copy", ["copy", ...RULE_SOURCES, "shared/format"]),
    onlyFrom("data", ["data", "domain", "shared/constants"]),
    onlyFrom("domain", ["domain", "shared/constants", "shared/text"]),
    onlyFrom("shared/constants", ["domain", "shared/constants"]),
    onlyFrom("shared/rules", RULE_SOURCES),
    onlyFrom("shared/text", RULE_SOURCES),
    {
      ...onlyFrom("shared", ["copy", "data", "domain", "shared"]),
      from: {
        path: "^src/shared/",
        pathNot: "^src/shared/(constants|rules|text)/",
      },
    },
    {
      name: "shared-without-browser-helpers",
      comment:
        "Keep browser helpers out of shared modules that the server can load.",
      severity: "error",
      from: { path: "^src/shared/", pathNot: "^src/shared/browser/" },
      to: { path: "^src/shared/browser/" },
    },
    {
      // Paths and themes name Next.js routes and load Next.js fonts.
      name: "lower-layers-without-frameworks",
      comment: "Keep React and Next.js out of this module.",
      severity: "error",
      from: {
        path: "^src/(data|domain|shared)/",
        pathNot: "^src/shared/(paths|themes)/",
      },
      to: { path: UI_FRAMEWORK },
    },
    {
      name: "lower-layers-without-server-packages",
      comment: "This module must be safe in the browser and on the server.",
      severity: "error",
      from: { path: "^src/(copy|data|domain|shared)/" },
      to: { path: [STORAGE, SERVER_PACKAGE] },
    },
    {
      name: "lower-layers-without-node",
      comment: "This module must be safe in the browser and on the server.",
      severity: "error",
      from: { path: "^src/(copy|data|domain|shared)/" },
      to: { dependencyTypes: ["core"] },
    },

    // Helpers that belong to one layer.
    {
      name: "actions-shared-is-private",
      comment: "actions/shared/ is private to its layer.",
      severity: "error",
      from: { pathNot: "^src/actions/" },
      to: { path: "^src/actions/shared/" },
    },
    {
      name: "layer-helpers-below-features",
      comment: "actions/shared/ cannot import the actions that use it.",
      severity: "error",
      from: { path: "^src/actions/shared/" },
      to: { path: "^src/actions/", pathNot: "^src/actions/shared/" },
    },
    {
      name: "server-shared-below-features",
      comment:
        "Tables and shared server helpers cannot import the feature modules that use them.",
      severity: "error",
      from: { path: "^src/server/(db|email)/(tables|shared)/" },
      to: { path: "^src/server/$1/features/" },
    },
    {
      name: "actions-define-their-functions",
      comment:
        "Define the Server Action here. Keep helpers private to the action.",
      severity: "error",
      from: { path: "^src/actions/", pathNot: "^src/actions/shared/" },
      to: { dependencyTypes: ["export"] },
    },

    // Components and hooks.
    {
      name: "ui-without-features",
      comment:
        "Reusable components cannot import from components/features/, directly or through a hook.",
      severity: "error",
      from: { path: "^src/components/ui/" },
      to: { path: "^src/components/features/", reachable: true },
    },
    {
      name: "ui-without-app-rules",
      comment:
        "Reusable components know nothing about the app's data. Move this component into components/features/.",
      severity: "error",
      from: { path: "^src/components/ui/" },
      to: { path: "^src/(domain|shared/(constants|rules))/" },
    },
    {
      name: "hooks-without-components",
      comment:
        "Hooks can import types and plain helpers from components/, not components.",
      severity: "error",
      from: { path: "^src/hooks/" },
      to: {
        path: "^src/components/.*[.][jt]sx$",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "browser-code-without-server",
      comment:
        "Client code must reach server-only operations through a Server Action.",
      severity: "error",
      from: { path: BROWSER_CODE },
      to: {
        path: [
          "^src/(server/|proxy[.]|middleware[.]|instrumentation[.])",
          STORAGE,
          SERVER_PACKAGE,
        ],
      },
    },
    {
      name: "browser-code-calls-actions",
      comment:
        "Client code can import callable Server Actions only. Put shared types in domain/.",
      severity: "error",
      from: { path: BROWSER_CODE },
      to: { path: "^src/actions/", dependencyTypes: ["type-only"] },
    },

    // The server.
    {
      name: "server-without-actions",
      comment:
        "Server operations cannot import Server Actions. Call the feature operation directly.",
      severity: "error",
      from: { path: "^src/server/" },
      to: { path: "^src/actions/" },
    },
    {
      name: "server-without-browser-code",
      comment:
        "Actions and server operations cannot depend on hooks or browser helpers.",
      severity: "error",
      from: { path: "^src/(actions|server)/" },
      to: { path: BROWSER_CODE },
    },
    {
      name: "server-without-components",
      comment:
        "Actions and server operations cannot depend on components. Only server/db/features/ can import their types.",
      severity: "error",
      from: {
        path: "^src/(actions|server)/",
        pathNot: "^src/server/db/features/",
      },
      to: { path: "^src/components/" },
    },
    {
      name: "db-features-without-components",
      comment:
        "Modules in server/db/features/ can import types from components/, not values.",
      severity: "error",
      from: { path: "^src/server/db/features/" },
      to: { path: "^src/components/", dependencyTypesNot: ["type-only"] },
    },
    {
      name: "rendering-without-browser-code",
      comment:
        'Render a "use client" component rather than importing a hook or browser helper.',
      severity: "error",
      from: { path: "^src/app/", pathNot: ERROR_ENTRY },
      to: { path: BROWSER_CODE },
    },
    {
      name: "storage-behind-features",
      comment:
        "Routes, components, and actions use feature operations. Keep tables, database helpers, email, and storage adapters behind them.",
      severity: "error",
      from: { path: "^src/(actions|app|components)/" },
      to: {
        path: [
          "^src/server/(infrastructure|email)/",
          "^src/server/db/(tables|shared)/",
          STORAGE,
        ],
      },
    },
    {
      // Zotero completes its OAuth handshake with a browser redirect.
      name: "rendering-without-writes",
      comment:
        "Rendering cannot import server writes. A database or Zotero module that rendering may import is named *-reads.ts. Submit writes through an action. Name a route handler that writes in this rule.",
      severity: "error",
      from: {
        path: "^src/(app|components)/",
        pathNot: "^src/app/api/zotero/callback/route[.]ts$",
      },
      to: {
        path: [
          "^src/server/(db/features|zotero)/",
          "^src/server/auth/(sign-in-links|authenticate-emailed-link)[.]ts$",
        ],
        pathNot: "-reads[.]ts$",
      },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    // Boundaries apply to type-only imports too.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      conditionNames: ["import", "types", "node", "default"],
      exportsFields: ["exports"],
    },
  },
};
