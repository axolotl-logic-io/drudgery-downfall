"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { MOST_ZOTERO_OBJECTS } from "@/constants/features/zotero/zotero.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  REFERENCE_CHANGE,
  type ReferenceChange,
} from "@/domain/features/zotero/zotero.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import {
  editZoteroReference,
  moveZoteroReference,
} from "@/server/features/zotero/zotero-reference-writes.ts";
import { syncZoteroPassage } from "@/server/features/zotero/zotero-sync.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const PASSAGE_ARGUMENTS = z.object({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
});

const REFERENCE_CHANGE_ARGUMENTS = PASSAGE_ARGUMENTS.extend({
  change: REFERENCE_CHANGE,
});

async function zoteroResult<Input, Outcome extends string>(
  schema: z.ZodType<Input>,
  raw: unknown,
  run: (user: UserId, input: Input) => Promise<Outcome>,
  messages: Record<NoInfer<Outcome>, string | undefined> & {
    readonly failed: string;
  },
): Promise<ActionResult> {
  const t = await getTranslations();
  const input = schema.safeParse(raw);
  if (!input.success) {
    return { kind: "problem", text: t("zotero.settings.unavailable") };
  }
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const { id: user } = await requireUser();
      const message = messages[await run(user, input.data)];
      if (message !== undefined) {
        return { kind: "problem", text: message };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
    messages.failed,
  );
}

async function syncZoteroPassageAction(
  grimoireId: string,
  passageId: string,
): Promise<ActionResult> {
  const t = await getTranslations();
  return await zoteroResult(
    PASSAGE_ARGUMENTS,
    { grimoireId, passageId },
    (user, where) => syncZoteroPassage(user, where.grimoireId, where.passageId),
    {
      "access-ended": t("zotero.problems.access-ended"),
      "collection-missing": t("zotero.problems.collection-missing"),
      "other-account": t("zotero.problems.other-account"),
      "zotero-unavailable": t("zotero.problems.zotero-unavailable"),
      "zotero-busy": t("zotero.problems.zotero-busy"),
      "collection-too-large": t("zotero.problems.collection-too-large", {
        max: MOST_ZOTERO_OBJECTS,
      }),
      "site-fault": t("zotero.problems.site-fault"),
      failed: t("zotero.problems.site-fault"),
      synced: undefined,
      "already-syncing": t("zotero.list.alreadySyncing"),
      missing: t("zotero.settings.unavailable"),
    },
  );
}

async function changeZoteroReferenceAction(
  grimoireId: string,
  passageId: string,
  change: ReferenceChange,
): Promise<ActionResult> {
  const t = await getTranslations();
  return await zoteroResult(
    REFERENCE_CHANGE_ARGUMENTS,
    { grimoireId, passageId, change },
    (user, { change: edit, ...place }) => {
      const where = { ...place, referenceId: edit.id };
      if (edit.kind === "mark") {
        return editZoteroReference(user, where, { checked: edit.checked });
      }
      if (edit.kind === "move") {
        return moveZoteroReference(user, where, edit.before);
      }
      return editZoteroReference(user, where, { buried: edit.buried });
    },
    {
      saved: undefined,
      unchanged: undefined,
      missing: t("zotero.list.referenceGone"),
      closed: t("zotero.list.marksClosed"),
      failed: t("zotero.list.changeFailed"),
    },
  );
}

async function removeZoteroPassageAction(
  grimoireId: string,
  passageId: string,
): Promise<ActionResult> {
  const t = await getTranslations();
  const result = await zoteroResult(
    PASSAGE_ARGUMENTS,
    { grimoireId, passageId },
    (user, where) =>
      removeZoteroPassage(user, where.grimoireId, where.passageId),
    {
      removed: undefined,
      missing: t("zotero.settings.unavailable"),
      failed: t("passages.removeFailed"),
    },
  );
  if (result.kind === "problem") {
    return result;
  }
  return redirect(grimoirePath(GRIMOIRE_ID.parse(grimoireId)));
}

export {
  changeZoteroReferenceAction,
  removeZoteroPassageAction,
  syncZoteroPassageAction,
};
