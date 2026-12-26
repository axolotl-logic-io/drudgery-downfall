import { itemWords } from "@/client/shared/features/passages/item-words.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import type { Translate } from "@/i18n/translate.ts";

function changeStatus(
  t: Translate,
  change: TaskChange,
  kind: PassageKind,
): string | undefined {
  const words = itemWords(kind);
  switch (change.kind) {
    case "move":
    case "place":
      return undefined;
    case "check":
      return change.checkedOff
        ? t("passages.checkedOff")
        : t("passages.unchecked");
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
