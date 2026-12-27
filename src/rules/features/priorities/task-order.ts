import type { TaskId } from "@/domain/features/passages/task.ts";

function inTaskOrder<Item extends { readonly id: TaskId }>(
  items: readonly Item[],
  order: readonly TaskId[],
): readonly Item[] {
  const places = new Map(order.map((id, place) => [id, place]));
  return items.toSorted(
    (left, right) => (places.get(left.id) ?? 0) - (places.get(right.id) ?? 0),
  );
}

export { inTaskOrder };
