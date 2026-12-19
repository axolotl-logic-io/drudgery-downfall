// Moves id in order to just before target, or to the end with no target, as a
// reorderable list's onMove does.
function moveBefore(
  order: readonly string[],
  id: string,
  target: string | undefined,
): string[] {
  const rest = order.filter((each) => each !== id);
  let at = rest.length;
  if (target !== undefined && rest.includes(target)) {
    at = rest.indexOf(target);
  }
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

// An onMove for a story's list: it moves the row in order and hands the new
// order to change.
function reorderBy(
  order: readonly string[],
  change: (next: readonly string[]) => void,
): (id: string, target: string | undefined) => Promise<boolean> {
  return (id: string, target: string | undefined): Promise<boolean> => {
    change(moveBefore(order, id, target));
    return Promise.resolve(true);
  };
}

type Lists = Readonly<Record<string, readonly string[]>>;

// A transfer for a story's group of lists: it takes the row out of every list
// and puts it in the list named to, before the row before.
function transferBy(
  lists: Lists,
  change: (next: Lists) => void,
): (id: string, to: string, before: string | undefined) => Promise<boolean> {
  return (
    id: string,
    to: string,
    before: string | undefined,
  ): Promise<boolean> => {
    const next: Record<string, readonly string[]> = {};
    for (const [name, rows] of Object.entries(lists)) {
      next[name] = rows.filter((row) => row !== id);
    }
    next[to] = moveBefore(next[to] ?? [], id, before);
    change(next);
    return Promise.resolve(true);
  };
}

// An onMove for one list in a story's group: it moves the row within the
// list named name.
function reorderWithin(
  lists: Lists,
  name: string,
  change: (next: Lists) => void,
): (id: string, target: string | undefined) => Promise<boolean> {
  const transfer = transferBy(lists, change);
  return (id: string, target: string | undefined): Promise<boolean> =>
    transfer(id, name, target);
}

export type { Lists };
export { moveBefore, reorderBy, reorderWithin, transferBy };
