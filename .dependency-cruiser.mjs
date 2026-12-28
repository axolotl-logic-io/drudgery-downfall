const LAYERS =
  "^src/(actions|app|cli|client|data|domain|i18n|rules|server|shared)/";
// Each program in cli/ is split by itself. cli/base/ and cli/shared/ hold what
// the programs share.
const PROGRAMS = "cli/(?:drudgery|drudgery-dashboard)";
const FOR_PROGRAMS = ["cli/base", "cli/shared", "domain", "shared"];
const SPLIT = `actions|${PROGRAMS}|client|data|domain|rules|server`;
const SPLIT_CATEGORY = "^src/(actions|cli|client|data|domain|rules|server)/";
const SPLIT_FOLDER = [
  `^src/(${SPLIT})/(features/[^/]+|shared)/`,
  "^src/cli/(base|shared)/",
  "^src/cli/(drudgery|drudgery-dashboard)/(base/|(main|program)[.]ts$)",
  "^src/client/base/",
  "^src/server/constants/",
];
const ROOT_ENTRY =
  "^src/(proxy|middleware|instrumentation|instrumentation-client)[.]ts$";
const APP_ENTRY =
  "/(page|layout|template|default|loading|error|global-error|not-found|global-not-found|route|manifest|robots|sitemap|icon|apple-icon|opengraph-image|twitter-image)[.][jt]sx?$";
const APP_CODE = "^src/app/.*[.][cm]?[jt]sx?$";
const ERROR_ENTRY = "/(global-)?error[.]tsx$";

const PATH_MODULE = "^src/(client/)?shared/features/.*-path[.]ts$";
// Code that needs a browser: hooks, the files directly in client/shared/, and
// the helpers named here.
const BROWSER_CODE = [
  "^src/client/shared/[^/]+$",
  "^src/client/.*/use-[^/]+$",
  "^src/client/base/async-event[.]",
  "^src/client/features/(essays/paragraph-dom|sounds/sound-effects|timer/duration-name)[.]",
];
const PLAIN_CLIENT = "client/shared/(constants|features|utils)";
const PLAIN_CODE = `^src/(data|domain|i18n|rules|shared|server/constants|${PLAIN_CLIENT})/`;
const SERVER_CODE = "^src/(server/|proxy[.]|middleware[.]|instrumentation[.])";
const FEATURE_READS = "^src/server/features/.*-reads[.]ts$";
const STORAGE = "(^|node_modules/)(@types/)?(pg|drizzle-orm)(/|$)";
const UI_FRAMEWORK = "(^|node_modules/)(@types/)?(react|react-dom|next)(/|$)";
const SERVER_PACKAGE =
  "(^|node_modules/)(server-only|@vercel/functions|next/(cache|headers|server)([.]js|$))";

function onlyFrom(folder, sources) {
  const sourceFolders = sources.map((source) => `${source}/`).join(", ");
  return {
    name: `${folder.replaceAll("/", "-")}-sources`,
    comment: `Modules in ${folder}/ can import only from ${sourceFolders}.`,
    from: { path: `^src/${folder}/` },
    to: { path: "^src/", pathNot: `^src/(${sources.join("|")})/` },
  };
}

function misplaced(name, comment, paths) {
  const rule = { comment };
  return [
    { ...rule, name, from: paths, to: {} },
    { ...rule, name: `${name}-imported`, from: {}, to: paths },
    {
      ...rule,
      name: `${name}-orphan`,
      from: { ...paths, orphan: true },
      to: {},
    },
  ];
}

const LAYER_COMMENT =
  "Move this module into app/, actions/, cli/, client/, data/, domain/, i18n/, rules/, server/, or shared/.";
const SPLIT_COMMENT =
  "Move this module into its category's features/<feature>/ folder, or into shared/ when no feature owns it.";
const SHARED_COMMENT =
  "Move this module into shared/features/<feature>/ or shared/constants/, or put it directly in shared/.";
const PORTABLE_COMMENT =
  "This module must be safe in the browser and on the server.";
const APP_COMMENT =
  "Move this implementation out of app/. Keep Next.js entry points and route assets here.";

export default {
  forbidden: [
    ...misplaced("outside-layers", LAYER_COMMENT, {
      path: "^src/",
      pathNot: [LAYERS, ROOT_ENTRY],
    }),
    ...misplaced("features-or-shared", SPLIT_COMMENT, {
      path: SPLIT_CATEGORY,
      pathNot: SPLIT_FOLDER,
    }),
    ...misplaced("shared-folders", SHARED_COMMENT, {
      path: "^src/shared/.+/",
      pathNot: "^src/shared/(constants|features/[^/]+)/",
    }),
    ...misplaced("app-entries-only", APP_COMMENT, {
      path: APP_CODE,
      pathNot: APP_ENTRY,
    }),
    {
      name: "shared-below-features",
      comment:
        "A category's shared/ folder cannot import from its features/ folder.",
      from: { path: `^src/(${SPLIT})/shared/` },
      to: { path: "^src/$1/features/" },
    },
    {
      name: "root-shared-below-features",
      comment:
        "Only shared/features/ can import from shared/features/ within shared/.",
      from: { path: "^src/shared/", pathNot: "^src/shared/features/" },
      to: { path: "^src/shared/features/" },
    },
    {
      name: "app-is-the-top",
      comment:
        "Application modules cannot import from app/. Move the shared code to its owning layer.",
      from: { path: "^src/", pathNot: "^src/app/" },
      to: { path: "^src/app/" },
    },

    onlyFrom("i18n", ["i18n"]),
    onlyFrom("cli/base", ["cli/base"]),
    onlyFrom("cli/shared", FOR_PROGRAMS),
    onlyFrom("cli/drudgery", ["cli/drudgery", ...FOR_PROGRAMS]),
    onlyFrom("cli/drudgery/base", ["cli/base", "cli/drudgery/base"]),
    onlyFrom("cli/drudgery-dashboard", [
      "cli/drudgery-dashboard",
      ...FOR_PROGRAMS,
    ]),
    onlyFrom("cli/drudgery-dashboard/base", [
      "cli/base",
      "cli/drudgery-dashboard/base",
    ]),
    {
      name: "cli-without-components",
      comment:
        "Only drudgery-dashboard compiles components. The rest of cli/ runs in Node as it is.",
      from: { path: "^src/cli/", pathNot: "^src/cli/drudgery-dashboard/" },
      to: { path: ["[.][jt]sx$", UI_FRAMEWORK, "(^|node_modules/)ink(/|$)"] },
    },
    {
      name: "cli-stands-alone",
      comment:
        "The site cannot import from cli/. Move the shared code to domain/ or shared/.",
      from: { path: "^src/", pathNot: "^src/cli/" },
      to: { path: "^src/cli/" },
    },
    onlyFrom("data", ["data", "domain", "shared/constants"]),
    onlyFrom("domain", ["domain", "server", "shared/constants"]),
    {
      name: "domain-uses-server-types-only",
      comment:
        "A domain type can come from the fields a read selects. Import the type, never server code.",
      from: { path: "^src/domain/" },
      to: { path: "^src/server/", dependencyTypesNot: ["type-only"] },
    },
    onlyFrom("rules", ["data", "domain", "rules", "shared"]),
    onlyFrom("shared", ["domain", "shared"]),
    onlyFrom("shared/constants", ["domain", "shared/constants"]),
    onlyFrom("server/constants", ["server/constants"]),
    {
      name: "plain-client-code-sources",
      comment:
        "Modules in client/shared/constants/, features/, and utils/ can import only from each other, domain/, and shared/.",
      from: { path: `^src/${PLAIN_CLIENT}/` },
      to: { path: "^src/", pathNot: `^src/(domain|shared|${PLAIN_CLIENT})/` },
    },
    {
      name: "lower-layers-without-frameworks",
      comment: "Keep React and Next.js out of this module.",
      from: {
        path: PLAIN_CODE,
        pathNot: [PATH_MODULE, "^src/i18n/"],
      },
      to: { path: UI_FRAMEWORK },
    },
    {
      name: "path-modules-use-types-only",
      comment:
        "A *-path.ts module can import the Route type, not Next.js code.",
      from: { path: PATH_MODULE },
      to: { path: UI_FRAMEWORK, dependencyTypesNot: ["type-only"] },
    },
    {
      name: "lower-layers-without-server-packages",
      comment: PORTABLE_COMMENT,
      from: { path: PLAIN_CODE },
      to: { path: [STORAGE, SERVER_PACKAGE] },
    },
    {
      name: "lower-layers-without-node",
      comment: PORTABLE_COMMENT,
      from: { path: PLAIN_CODE },
      to: { dependencyTypes: ["core"] },
    },

    {
      name: "actions-shared-is-private",
      comment: "actions/shared/ is private to its layer.",
      from: { pathNot: "^src/actions/" },
      to: { path: "^src/actions/shared/" },
    },
    {
      name: "actions-define-their-functions",
      comment:
        "Define the Server Action here. Keep helpers private to the action.",
      from: { path: "^src/actions/", pathNot: "^src/actions/shared/" },
      to: { dependencyTypes: ["export"] },
    },

    {
      name: "base-without-features",
      comment:
        "Reusable components cannot import from client/features/, directly or through a hook.",
      from: { path: "^src/client/base/" },
      to: { path: "^src/client/features/", reachable: true },
    },
    {
      name: "base-without-app-rules",
      comment:
        "Reusable components know nothing about the app's data. Move this component into client/features/.",
      from: { path: "^src/client/base/" },
      to: { path: `^src/(domain|rules|shared|${PLAIN_CLIENT})/` },
    },
    {
      name: "hooks-without-components",
      comment:
        "Hooks and browser helpers can import types and plain helpers, not components.",
      from: { path: BROWSER_CODE },
      to: {
        path: "^src/client/.*[.][jt]sx$",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "browser-code-without-server",
      comment:
        "Client code must reach server-only operations through a Server Action.",
      from: { path: BROWSER_CODE },
      to: {
        path: [SERVER_CODE, STORAGE, SERVER_PACKAGE],
      },
    },
    {
      name: "browser-code-calls-actions",
      comment:
        "Client code can import callable Server Actions only. Put shared types in domain/.",
      from: { path: BROWSER_CODE },
      to: { path: "^src/actions/", dependencyTypes: ["type-only"] },
    },

    {
      name: "server-without-actions",
      comment:
        "Server operations cannot import Server Actions. Call the feature operation directly.",
      from: { path: "^src/server/" },
      to: { path: "^src/actions/" },
    },
    {
      name: "server-without-browser-code",
      comment:
        "Actions and server operations cannot depend on hooks or browser helpers.",
      from: { path: "^src/(actions|server)/" },
      to: { path: BROWSER_CODE },
    },
    {
      name: "server-without-client",
      comment:
        "Actions and server operations cannot depend on client/. Only the *-reads.ts modules in server/features/ can import its types.",
      from: {
        path: "^src/(actions|server)/",
        pathNot: FEATURE_READS,
      },
      to: { path: "^src/client/" },
    },
    {
      name: "server-reads-without-client",
      comment: "A *-reads.ts module can import types from client/, not values.",
      from: { path: FEATURE_READS },
      to: { path: "^src/client/", dependencyTypesNot: ["type-only"] },
    },
    {
      name: "rendering-without-browser-code",
      comment:
        'Render a "use client" component rather than importing a hook or browser helper.',
      from: { path: "^src/app/", pathNot: ERROR_ENTRY },
      to: { path: BROWSER_CODE },
    },
    {
      name: "storage-behind-features",
      comment:
        "Routes, components, and actions use feature operations. Keep server/shared/, the Zotero API client, and the *-email.ts modules behind them.",
      from: { path: "^src/(actions|app|client)/" },
      to: {
        path: [
          "^src/server/shared/",
          "^src/server/features/zotero/api/",
          "^src/server/features/.*-email[.]ts$",
          STORAGE,
        ],
      },
    },
    {
      name: "rendering-without-writes",
      comment:
        "Rendering cannot import server writes. Rendering can import current-user.ts, local-path.ts, and the modules named *-reads.ts. Submit writes through an action. Name a route handler that writes in this rule.",
      from: {
        path: "^src/(app|client)/",
        pathNot:
          "^src/app/api/(zotero/callback|analytics|analytics/export|cli/.+|errors|schedules/usage-totals)/route[.]ts$",
      },
      to: {
        path: "^src/server/features/",
        pathNot: [
          "-reads[.]ts$",
          "^src/server/features/accounts/(current-user|local-path)[.]ts$",
        ],
      },
    },
  ].map((rule) => ({ ...rule, severity: "error" })),
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      conditionNames: ["import", "types", "node", "default"],
      exportsFields: ["exports"],
    },
  },
};
