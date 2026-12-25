import { mkdirSync, mkdtempSync, realpathSync } from "node:fs";
import { cp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { ROOT } from "#scripts/repository-root.mts";

const CHECKOUT_SCRATCH = join(ROOT, ".test-scratch");
const LABEL = /^[a-z0-9-]+$/u;
const SCRATCH_PREFIX = "drudgery-downfall-scratch-";

function isInside(directory: string, parent: string): boolean {
  const path = relative(parent, directory);
  return (
    path !== "" &&
    path !== ".." &&
    !path.startsWith(`..${sep}`) &&
    !isAbsolute(path)
  );
}

function scratchDirectory(
  label: string,
  { inCheckout = false }: { inCheckout?: boolean } = {},
): string {
  if (!LABEL.test(label)) {
    throw new Error(`Invalid scratch directory label: ${label}`);
  }
  let parent = realpathSync(tmpdir());
  if (inCheckout === true) {
    mkdirSync(CHECKOUT_SCRATCH, { recursive: true });
    parent = CHECKOUT_SCRATCH;
  }
  return mkdtempSync(join(parent, `${SCRATCH_PREFIX}${label}-`));
}

function isScratchPath(directory: string): boolean {
  const temporary = realpathSync(tmpdir());
  return [temporary, CHECKOUT_SCRATCH].some(
    (parent) =>
      isInside(directory, parent) &&
      relative(parent, directory).startsWith(SCRATCH_PREFIX),
  );
}

function ensureScratchDirectory(path: string): void {
  const directory = resolve(path);
  if (!isScratchPath(directory)) {
    throw new Error(`Directory is outside test scratch space: ${directory}`);
  }
  mkdirSync(directory, { recursive: true });
}

async function copyScratchTree(
  source: string,
  destination: string,
): Promise<void> {
  const directory = resolve(destination);
  if (!isScratchPath(directory)) {
    throw new Error(
      `Copy destination is outside test scratch space: ${directory}`,
    );
  }
  await cp(source, directory, { recursive: true, verbatimSymlinks: true });
}

export { copyScratchTree, ensureScratchDirectory, scratchDirectory };
