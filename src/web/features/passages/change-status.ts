import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import type { Translate } from "@/i18n/translate.ts";
import { itemWords } from "@/web/features/passages/item-words.ts";
import { otherTaskKind } from "@/web/features/passages/other-task-list.ts";

/** What to say after a change. One that shows in place, and that people can reverse there, says nothing. */
function changeStatus(t: Translate, change: TaskChange, kind: PassageKind): string | undefined {
  const words = itemWords(kind);
  const other = otherTaskKind(kind);
  if (change.kind === "edit" && change.destination !== undefined && other !== undefined) {
    return t(`passages.turned.${other}`);
  }
  switch (change.kind) {
    case "move":
    case "place":
    case "check":
      return undefined;
    case "split":
      return t(`${words}.taskSplit`, { count: change.texts.length });
    case "add":
      return t(`${words}.taskAdded`);
    case "edit":
      return t(`${words}.taskEdited`);
    default:
      return t(`${words}.taskRemoved`);
  }
}

export { changeStatus };
