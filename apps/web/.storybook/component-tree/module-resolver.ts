import {
  componentId,
  type FileModel,
  type NameRef,
} from "./component-source.ts";

// Resolves a component name in a file to the component it means: one of the
// site's, through its imports and re-exports, or a library's.

// Following re-exports further than this means a cycle.
const MAX_EXPORT_HOPS = 8;
const PATH_SEPARATOR = "/";
const SOURCE_ALIAS = "@/";
const SOURCE_DIRECTORY = "src/";

type Resolved =
  | { readonly kind: "project"; readonly id: string }
  | { readonly kind: "library"; readonly text: string };
function joinPath(directory: string, specifier: string): string {
  const parts = directory.split(PATH_SEPARATOR);
  for (const part of specifier.split(PATH_SEPARATOR)) {
    if (part === "..") {
      parts.pop();
    } else if (part !== ".") {
      parts.push(part);
    }
  }
  return parts.join(PATH_SEPARATOR);
}

function dirname(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf(PATH_SEPARATOR)));
}

// Resolves the site's own module specifiers to their files.
function resolveModule(
  from: string,
  specifier: string,
  files: ReadonlyMap<string, FileModel>,
): FileModel | undefined {
  let base: string | undefined;
  if (specifier.startsWith(SOURCE_ALIAS)) {
    base = `${SOURCE_DIRECTORY}${specifier.slice(SOURCE_ALIAS.length)}`;
  } else if (specifier.startsWith(".")) {
    base = joinPath(dirname(from), specifier);
  }
  if (base === undefined) {
    return undefined;
  }
  for (const candidate of [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    `${base}/index.tsx`,
    `${base}/index.ts`,
  ]) {
    const file = files.get(candidate);
    if (file !== undefined) {
      return file;
    }
  }
  return undefined;
}

class Resolver {
  readonly #files: ReadonlyMap<string, FileModel>;

  constructor(files: ReadonlyMap<string, FileModel>) {
    this.#files = files;
  }

  resolve(file: FileModel, ref: NameRef): Resolved | undefined {
    if (ref.member === undefined) {
      if (file.components.has(ref.root)) {
        return { kind: "project", id: componentId(file.path, ref.root) };
      }
      const binding = file.imports.get(ref.root);
      if (binding === undefined || binding.kind === "namespace") {
        return undefined;
      }
      return this.#imported(file, binding.module, binding.name, ref);
    }
    const binding = file.imports.get(ref.root);
    if (binding === undefined) {
      return undefined;
    }
    if (binding.kind === "namespace") {
      return this.#imported(file, binding.module, ref.member, ref);
    }
    if (resolveModule(file.path, binding.module, this.#files) === undefined) {
      return { kind: "library", text: ref.text };
    }
    return undefined;
  }

  #imported(
    file: FileModel,
    module: string,
    name: string,
    ref: NameRef,
  ): Resolved | undefined {
    const target = resolveModule(file.path, module, this.#files);
    if (target === undefined) {
      if (module.startsWith(SOURCE_ALIAS) || module.startsWith(".")) {
        return undefined;
      }
      return { kind: "library", text: ref.text };
    }
    return this.#exported(target, name, MAX_EXPORT_HOPS);
  }

  #exported(file: FileModel, name: string, hops: number): Resolved | undefined {
    const target = file.exports.get(name);
    if (target === undefined || hops === 0) {
      return undefined;
    }
    if (target.kind === "reexport") {
      const next = resolveModule(file.path, target.module, this.#files);
      if (next === undefined) {
        return undefined;
      }
      return this.#exported(next, target.name, hops - 1);
    }
    if (file.components.has(target.name)) {
      return { kind: "project", id: componentId(file.path, target.name) };
    }
    const binding = file.imports.get(target.name);
    if (binding !== undefined && binding.kind === "named") {
      const next = resolveModule(file.path, binding.module, this.#files);
      if (next !== undefined) {
        return this.#exported(next, binding.name, hops - 1);
      }
    }
    return undefined;
  }
}

export type { Resolved };
export { Resolver };
