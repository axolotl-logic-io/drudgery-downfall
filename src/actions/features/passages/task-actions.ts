"use server";

import { getTranslations } from "next-intl/server";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";
import {
  PASSAGE_CHANGE_REQUEST,
  type SavedPassageChange,
} from "@/domain/features/passages/task.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

async function changeTaskAction(
  request: unknown,
): Promise<ActionResult<SavedPassageChange>> {
  const t = await getTranslations();
  const input = PASSAGE_CHANGE_REQUEST.safeParse(request);
  if (!input.success) {
    const [, field, part] = input.error.issues[0]?.path ?? [];
    if (field === "text" || (field === "texts" && part !== undefined)) {
      return {
        kind: "problem",
        text: t("passages.invalidText", { max: TASK_LINE_MAX }),
      };
    }
    return { kind: "problem", text: t("passages.changeProblems.invalid") };
  }
  return await refuseAppError(
    async (): Promise<ActionResult<SavedPassageChange>> => {
      const user = await requireUser();
      const { grimoireId, passageId, change } = input.data;
      const written = await writePassageContents(
        user.id,
        grimoireId,
        passageId,
        change,
      );
      if (change.kind === "place" && written.kind === "unchanged") {
        return { kind: "saved" };
      }
      if (written.kind === "duplicate") {
        const already =
          change.kind === "move"
            ? "passages.alreadyThere"
            : "grimoireOverview.adder.already";
        return {
          kind: "problem",
          text: t(already, {
            text: written.text,
            checkedOff: String(written.checkedOff),
          }),
        };
      }
      if (written.kind !== "saved") {
        return {
          kind: "problem",
          text: t(`passages.changeProblems.${written.kind}`),
        };
      }
      if (
        change.kind === "move" ||
        change.kind === "place" ||
        change.kind === "undo"
      ) {
        return { kind: "saved" };
      }
      return savedPassageChange({ grimoireId, passageId }, written.version);
    },
    (text) => ({ kind: "problem", text }),
    t("passages.changeFailed"),
  );
}

export { changeTaskAction };
