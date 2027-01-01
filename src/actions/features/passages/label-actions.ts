"use server";

import { z } from "zod";
import { nameReason } from "@/actions/shared/requested-action.ts";
import { type InvalidInput, type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { LABEL_ID } from "@/domain/features/passages/label.ts";
import { PASSAGE_WORD } from "@/domain/features/passages/passage.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { removeLabel, renameLabel } from "@/server/features/passages/label-writes.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";

const ADDRESS = z.object({ goalId: GOAL_ID, labelId: LABEL_ID });
const RENAME_REQUEST = ADDRESS.extend({ name: PASSAGE_WORD });

function renameProblem(t: Translate, { issues: [issue] }: z.ZodError): InvalidInput {
  if (issue?.path[0] !== "name") {
    return { text: t("labels.unavailable"), reason: "invalid-input" };
  }
  return {
    text: t("labels.nameProblem", { problem: issue.message, max: PASSAGE_WORD_MAX }),
    reason: nameReason(issue.message),
    field: "name",
  };
}

const renameLabelAction: UserAction<z.infer<typeof RENAME_REQUEST>> = userAction(
  {
    name: "label.rename",
    schema: RENAME_REQUEST,
    failed: "labels.failed",
    invalid: renameProblem,
  },
  async ({ t, user, refuse }, { name, ...address }) => {
    const renamed = await renameLabel(user.id, address, name);
    switch (renamed.kind) {
      case "missing":
        return refuse(renamed.kind, t("labels.unavailable"));
      case "name-taken":
        return refuse(renamed.kind, t("labels.nameTaken", { name: renamed.name }), "name");
      default:
        return { kind: "saved" };
    }
  },
);

const removeLabelAction: UserAction<z.infer<typeof ADDRESS>> = userAction(
  {
    name: "label.remove",
    schema: ADDRESS,
    failed: "labels.failed",
    invalid: "labels.unavailable",
  },
  async ({ t, user, refuse }, address) => {
    if ((await removeLabel(user.id, address)).kind === "missing") {
      return refuse("missing", t("labels.unavailable"));
    }
    return { kind: "saved" };
  },
);

export { removeLabelAction, renameLabelAction };
