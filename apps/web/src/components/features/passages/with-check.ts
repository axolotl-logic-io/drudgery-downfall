interface Checkable {
  readonly id: string;
  readonly checkedOff: boolean;
}

// The tasks with one of them checked off or unchecked.
function withCheck<Item extends Checkable>(
  items: readonly Item[],
  { id, checkedOff }: Checkable,
): readonly Item[] {
  return items.map((item) => {
    if (item.id === id) {
      return { ...item, checkedOff };
    }
    return item;
  });
}

export { withCheck };
