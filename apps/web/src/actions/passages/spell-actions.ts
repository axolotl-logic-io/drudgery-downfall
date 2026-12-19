"use server";

import { requireUser } from "@/server/auth/current-user.ts";
import { writePassageContents } from "@/server/writes/passages/spell-store.ts";
import { AppError } from "@/shared/contracts/app-error.ts";
import type {
  GrimoireActionResult,
  SavedGrimoireAction,
} from "@/shared/contracts/grimoire-action.ts";
import {
  PASSAGE_CHANGE_REQUEST,
  type PassageHistoryRequest,
} from "@/shared/domain/passages/spell.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";

interface SavedPassageChangeAction extends SavedGrimoireAction {
  readonly historyRequest?: PassageHistoryRequest;
}

async function changeSpellAction(
  request: unknown,
): Promise<GrimoireActionResult<SavedPassageChangeAction>> {
  const user = await requireUser();
  const input = PASSAGE_CHANGE_REQUEST.safeParse(request);
  if (!input.success) {
    return { kind: "problem", text: PASSAGES_COPY.invalidChange };
  }
  try {
    const { questId, listId, change } = input.data;
    const written = await writePassageContents(
      user.id,
      questId,
      listId,
      change,
    );
    if (change.kind === "place" && written.result === "unchanged") {
      return { kind: "saved" };
    }
    if (written.result !== "saved") {
      return {
        kind: "problem",
        text: PASSAGES_COPY.changeProblems[written.result],
      };
    }
    if (change.kind === "move" || change.kind === "place") {
      return { kind: "saved" };
    }
    const { version } = written;
    let kind: PassageHistoryRequest["change"]["kind"] = "undo";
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

export { changeSpellAction };
