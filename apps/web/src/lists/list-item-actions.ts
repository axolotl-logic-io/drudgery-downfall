"use server";

import { requireUser } from "@/auth/current-user.ts";
import type {
  QuestActionResult,
  SavedQuestAction,
} from "@/components/use-quest-action.ts";
import { AppError } from "@/errors/app-error.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";
import { LIST_CHANGE_REQUEST, type ListHistoryRequest } from "./list-item.ts";
import { writeListContents } from "./list-item-store.ts";

interface SavedListChangeAction extends SavedQuestAction {
  readonly historyRequest?: ListHistoryRequest;
}

async function changeListItemAction(
  request: unknown,
): Promise<QuestActionResult<SavedListChangeAction>> {
  const user = await requireUser();
  const input = LIST_CHANGE_REQUEST.safeParse(request);
  if (!input.success) {
    return { kind: "problem", text: LISTS_COPY.invalidChange };
  }
  try {
    const { questId, listId, change } = input.data;
    const written = await writeListContents(user.id, questId, listId, change);
    if (change.kind === "place" && written.result === "unchanged") {
      return { kind: "saved" };
    }
    if (written.result !== "saved") {
      return {
        kind: "problem",
        text: LISTS_COPY.changeProblems[written.result],
      };
    }
    if (change.kind === "move" || change.kind === "place") {
      return { kind: "saved" };
    }
    const { version } = written;
    let kind: ListHistoryRequest["change"]["kind"] = "undo";
    if (change.kind === "undo") {
      kind = "redo";
    }
    return {
      kind: "saved",
      historyRequest: { questId, listId, change: { kind, version } },
    };
  } catch (error) {
    if (error instanceof AppError) {
      return { kind: "problem", text: error.message };
    }
    throw error;
  }
}

export type { SavedListChangeAction };
export { changeListItemAction };
