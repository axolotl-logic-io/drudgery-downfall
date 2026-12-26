// Next bundles instrumentation.ts apart from the site, so the two don't share a
// WeakSet. A mark on the error itself reaches both.
const SAVED: unique symbol = Symbol.for("drudgery-downfall.saved-error");
const CAUSES_MAX = 4;

function markSaved(error: unknown): void {
  if (typeof error === "object" && error !== null) {
    Reflect.defineProperty(error, SAVED, { value: true });
  }
}

function wasSaved(error: unknown, depth: number = CAUSES_MAX): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  if (SAVED in error) {
    return true;
  }
  return "cause" in error && depth > 0 && wasSaved(error.cause, depth - 1);
}

export { markSaved, wasSaved };
