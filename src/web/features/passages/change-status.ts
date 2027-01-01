import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import type { Translate } from "@/i18n/translate.ts";
import { itemWords } from "@/web/features/passages/item-words.ts";
import { otherTaskKind } from "@/web/features/passages/other-task-list.ts";

function changeStatus(t: Translate, change: TaskChange, kind: PassageKind): string | undefined {
  const words = itemWords(kind);
  const other = otherTaskKind(kind);
  if (change.kind === "edit" && change.destination !== undefined && other !== undefined) {
    return t(`passages.turned.${other}`);
  }
  switch (change.kind) {
    case "move":
    case "place":
      return undefined;
    case "check":
      if (kind !== "habit") {
        return undefined;
      }
      return t(change.checkedOff ? "schedule.timeAdded" : "schedule.timeTaken");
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
