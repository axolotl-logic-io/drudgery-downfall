import type { Plugin, ViteUserConfig } from "vitest/config";

// List every package that the browser tests import. Vite would otherwise find a
// missing one mid-run and reload the tests.
// @vitejs/plugin-react add theirs.
const PREBUNDLED_DEPS: string[] = [
  "@base-ui/react/alert-dialog",
  "@base-ui/react/combobox",
  "@base-ui/react/dialog",
  "@base-ui/react/menu",
  "@base-ui/react/tabs",
  "culori",
  "docx",
  "drizzle-orm",
  "drizzle-orm/pg-core",
  "lucide-react",
  "next/cache",
  "next/dist/client/components/readonly-url-search-params.js",
  "next/dist/compiled/react",
  "next/dist/compiled/react-dom/client",
  "next/dist/compiled/react-dom/server.browser",
  "next/headers",
  "next/link",
  "next/navigation",
  "next/server",
  "react-dom/client",
  "react-dom/server",
  "tailwind-merge",
  "vitest-browser-react",
  "zod",
];

const PATH_OR_ALIAS = /^(?:\.|\/|@\/|#)/u;
const URL_SCHEME = /^[a-z][\d+.a-z-]*:/iu;
const NON_JS_PATH = /\.(?:css|html)$/u;
const VIRTUAL_ID_PREFIX = "\0";
const NESTED_DEP_SEPARATOR = ">";

const PLUGIN_NAME = "drudgery-downfall:prebundled-browser-deps";

type Environment = Parameters<NonNullable<Plugin["applyToEnvironment"]>>[0];

interface DepLists {
  include?: string[] | undefined;
  exclude?: string[] | undefined;
}

function isBareJsSpecifier(source: string): boolean {
  return !(
    source.startsWith(VIRTUAL_ID_PREFIX) ||
    PATH_OR_ALIAS.test(source) ||
    URL_SCHEME.test(source) ||
    source.includes("?") ||
    NON_JS_PATH.test(source)
  );
}

function isAppFile(importer: string, root: string): boolean {
  return (
    importer.startsWith(`${root}/`) && !importer.includes("/node_modules/")
  );
}

function isListed(source: string, { include, exclude }: DepLists): boolean {
  const isIncluded = (include ?? []).some(
    (entry) => entry.split(NESTED_DEP_SEPARATOR).at(-1)?.trim() === source,
  );
  return (
    isIncluded ||
    (exclude ?? []).some(
      (entry) => source === entry || source.startsWith(`${entry}/`),
    )
  );
}

function missingDepMessage(source: string, importer: string): string {
  return [
    `"${source}", imported by ${importer}, is not pre-bundled for the browser tests.`,
    "Vite's dependency discovery is off, so a missing package would be served unbundled.",
    "Add it to PREBUNDLED_DEPS in vitest.browser-deps.mts.",
  ].join(" ");
}

function missingDepCheck(environment: Environment): Plugin | false {
  const { config, logger } = environment;
  if (config.consumer !== "client") {
    return false;
  }
  return {
    name: `${PLUGIN_NAME}:check`,
    resolveId(source: string, importer: string | undefined): undefined {
      if (
        importer === undefined ||
        !isAppFile(importer, config.root) ||
        !isBareJsSpecifier(source) ||
        isListed(source, config.optimizeDeps)
      ) {
        return;
      }
      const message = missingDepMessage(
        source,
        importer.slice(config.root.length + 1),
      );
      logger.error(message);
      throw new Error(message);
    },
  };
}

function prebundledBrowserDeps(): Plugin {
  return {
    name: PLUGIN_NAME,
    enforce: "pre",
    config(): ViteUserConfig {
      return {
        optimizeDeps: { noDiscovery: true, include: [...PREBUNDLED_DEPS] },
      };
    },
    applyToEnvironment: missingDepCheck,
  };
}

export { prebundledBrowserDeps };
