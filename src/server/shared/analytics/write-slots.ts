// The pool has ten connections. Slow tracking writes that took them all would
// hold up everything else that the site does.
const SLOTS = 2;

const waiting = new Set<() => void>();
let used = 0;

function giveBack(): void {
  const [next] = waiting;
  if (next === undefined) {
    used -= 1;
  } else {
    waiting.delete(next);
    next();
  }
}

function take(limitMs: number): Promise<"taken" | "too-late"> {
  if (used < SLOTS) {
    used += 1;
    return Promise.resolve("taken");
  }
  const { promise, resolve } = Promise.withResolvers<"taken" | "too-late">();
  function start(): void {
    clearTimeout(timer);
    resolve("taken");
  }
  const timer = setTimeout(() => {
    waiting.delete(start);
    resolve("too-late");
  }, limitMs);
  waiting.add(start);
  return promise;
}

/** Runs the write when a slot is free, and drops it when none is in time. */
async function inWriteSlot(
  write: () => Promise<void>,
  limitMs: number,
): Promise<void> {
  if ((await take(limitMs)) === "too-late") {
    throw new Error("Too many tracking writes were waiting");
  }
  try {
    await write();
  } finally {
    giveBack();
  }
}

export { inWriteSlot, SLOTS };
