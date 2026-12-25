"use server";

import { getTranslations } from "next-intl/server";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import {
  QUICK_ADD_REQUEST,
  type QuickAddGrimoires,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActiveGrimoires } from "@/server/features/passages/passage-move-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

async function listQuickAddGrimoiresAction(): Promise<
  ActionResult<QuickAddGrimoires>
> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<ActionResult<QuickAddGrimoires>> => {
      const user = await requireUser();
      const grimoires = await readActiveGrimoires(user.id);
      return {
        kind: "saved",
        grimoires: grimoires.map(({ id, name, sharing, passages }) => ({
          id,
          name,
          sharing,
          passages,
        })),
      };
    },
    (text) => ({ kind: "problem", text }),
    t("quickAdd.loadFailed"),
  );
}

async function saveQuickAddAction(
  request: unknown,
): Promise<ActionResult<SavedPassageChange>> {
  const t = await getTranslations();
  const input = QUICK_ADD_REQUEST.safeParse(request);
  if (!input.success) {
    const [issue] = input.error.issues;
    if (issue?.path[0] === "text") {
      return {
        kind: "problem",
        text: t("quickAdd.problem", {
          problem: issue.message,
          max: TASK_LINE_MAX,
        }),
      };
    }
    return { kind: "problem", text: t("quickAdd.choosePassage") };
  }
  const { grimoireId, passageId, ...task } = input.data;
  return await refuseAppError(
    async (): Promise<ActionResult<SavedPassageChange>> => {
      const user = await requireUser();
      const written = await writePassageContents(
        user.id,
        grimoireId,
        passageId,
        { kind: "quick-add", ...task },
      );
      if (written.kind === "duplicate") {
        return {
          kind: "problem",
          text: t("grimoireOverview.adder.already", {
            text: written.text,
            checkedOff: String(written.checkedOff),
          }),
        };
      }
      if (written.kind === "inactive") {
        return { kind: "problem", text: t("passages.changeProblems.inactive") };
      }
      if (written.kind !== "saved") {
        return { kind: "problem", text: t("quickAdd.passageUnavailable") };
      }
      return savedPassageChange({ grimoireId, passageId }, written.version);
    },
    (text) => ({ kind: "problem", text }),
    t("quickAdd.failed"),
  );
}

export { listQuickAddGrimoiresAction, saveQuickAddAction };
