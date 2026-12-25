// The order of ids once id is just before the given one, or last without one.
// Undefined when there is no such one among the others.
function movedOrder<Id extends string>(
  ids: readonly Id[],
  id: Id,
  before: Id | undefined,
): readonly Id[] | undefined {
  const order = ids.filter((each) => each !== id);
  const at = before === undefined ? order.length : order.indexOf(before);
  if (at === -1) {
    return undefined;
  }
  order.splice(at, 0, id);
  return order;
}

export { movedOrder };
