// Lets plain Node run code that is written for the site's bundler. Load it with
// node --import.
import { type ResolveHookSync, registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { ROOT } from "#scripts/repository-root.mts";

const SOURCE = pathToFileURL(`${ROOT}/src/`);
const SOURCE_ALIAS = "@/";
// Next has no exports map, so Node needs the file's extension.
const NEXT_MODULE = /^next\/[\w-]+$/u;

function nodeSpecifier(specifier: string): string {
  if (specifier.startsWith(SOURCE_ALIAS)) {
    return new URL(specifier.slice(SOURCE_ALIAS.length), SOURCE).href;
  }
  if (NEXT_MODULE.test(specifier)) {
    return `${specifier}.js`;
  }
  return specifier;
}

function resolve(
  ...[specifier, context, nextResolve]: Parameters<ResolveHookSync>
): ReturnType<ResolveHookSync> {
  return nextResolve(nodeSpecifier(specifier), context);
}

registerHooks({ resolve });
