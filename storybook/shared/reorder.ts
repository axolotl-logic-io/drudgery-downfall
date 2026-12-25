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
export { reorderBy, reorderWithin, transferBy };
