"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  recordRefusedInput,
  requestedAction,
  requestedPlace,
} from "@/actions/shared/requested-action.ts";
import { MOST_ZOTERO_OBJECTS } from "@/constants/features/zotero/zotero.ts";
import type {
  ActionName,
  ActionReason,
} from "@/domain/features/analytics/usage-event.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  REFERENCE_CHANGE,
  type ReferenceChange,
  type SyncProblem,
} from "@/domain/features/zotero/zotero.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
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

type PassageArguments = z.infer<typeof PASSAGE_ARGUMENTS>;

const REFERENCE_CHANGE_ARGUMENTS = PASSAGE_ARGUMENTS.extend({
  change: REFERENCE_CHANGE,
});

const REFERENCE_ACTIONS: Readonly<Record<ReferenceChange["kind"], ActionName>> =
  {
    mark: "zotero.mark-reference",
    bury: "zotero.bury-reference",
    move: "zotero.move-reference",
  };

interface ZoteroWrite<Input, Refusal extends ActionReason> {
  readonly action: ActionName;
  readonly schema: z.ZodType<Input>;
  readonly run: (user: UserId, input: Input) => Promise<Refusal | "saved">;
  readonly messages: Readonly<Record<NoInfer<Refusal>, string>>;
  readonly failed: string;
}

async function zoteroResult<Input, Refusal extends ActionReason>(
  raw: unknown,
  { action, schema, run, messages, failed }: ZoteroWrite<Input, Refusal>,
): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(action, async (record): Promise<ActionResult> => {
        record.at(requestedPlace(raw));
        const input = schema.safeParse(raw);
        if (!input.success) {
          await recordRefusedInput(record, "invalid-input");
          return { kind: "problem", text: t("zotero.settings.unavailable") };
        }
        const { id: user } = await requireUser();
        record.by(user);
        const outcome = await run(user, input.data);
        if (outcome === "saved") {
          return { kind: "saved" };
        }
        record.refused(outcome);
        return { kind: "problem", text: messages[outcome] };
      }),
    (text) => ({ kind: "problem", text }),
    failed,
  );
}

async function syncZoteroPassageAction(
  grimoireId: string,
  passageId: string,
): Promise<ActionResult> {
  const t = await getTranslations();
  return await zoteroResult(
    { grimoireId, passageId },
    {
      action: "zotero.sync",
      schema: PASSAGE_ARGUMENTS,
      run: async (
        user: UserId,
        where: PassageArguments,
      ): Promise<SyncProblem | "already-syncing" | "missing" | "saved"> => {
        const outcome = await syncZoteroPassage(
          user,
          where.grimoireId,
          where.passageId,
        );
        return outcome === "synced" ? "saved" : outcome;
      },
      messages: {
        "access-ended": t("zotero.problems.access-ended"),
        "collection-missing": t("zotero.problems.collection-missing"),
        "other-account": t("zotero.problems.other-account"),
        "zotero-unavailable": t("zotero.problems.zotero-unavailable"),
        "zotero-busy": t("zotero.problems.zotero-busy"),
        "collection-too-large": t("zotero.problems.collection-too-large", {
          max: MOST_ZOTERO_OBJECTS,
        }),
        "site-fault": t("zotero.problems.site-fault"),
        "already-syncing": t("zotero.list.alreadySyncing"),
        missing: t("zotero.settings.unavailable"),
      },
      failed: t("zotero.problems.site-fault"),
    },
  );
}

async function changeZoteroReferenceAction(
  grimoireId: string,
  passageId: string,
  change: ReferenceChange,
): Promise<ActionResult> {
  const t = await getTranslations();
  const request = { grimoireId, passageId, change };
  return await zoteroResult(request, {
    action: requestedAction(
      request,
      REFERENCE_ACTIONS,
      "zotero.mark-reference",
    ),
    schema: REFERENCE_CHANGE_ARGUMENTS,
    run: async (
      user: UserId,
      { change: edit, ...place }: z.infer<typeof REFERENCE_CHANGE_ARGUMENTS>,
    ): Promise<"missing" | "closed" | "saved"> => {
      const where = { ...place, referenceId: edit.id };
      let outcome: Awaited<ReturnType<typeof editZoteroReference>>;
      if (edit.kind === "mark") {
        outcome = await editZoteroReference(user, where, {
          checked: edit.checked,
        });
      } else if (edit.kind === "move") {
        outcome = await moveZoteroReference(user, where, edit.before);
      } else {
        outcome = await editZoteroReference(user, where, {
          buried: edit.buried,
        });
      }
      return outcome === "unchanged" ? "saved" : outcome;
    },
    messages: {
      missing: t("zotero.list.referenceGone"),
      closed: t("zotero.list.marksClosed"),
    },
    failed: t("zotero.list.changeFailed"),
  });
}

async function removeZoteroPassageAction(
  grimoireId: string,
  passageId: string,
): Promise<ActionResult> {
  const t = await getTranslations();
  const result = await zoteroResult(
    { grimoireId, passageId },
    {
      action: "zotero.remove-list",
      schema: PASSAGE_ARGUMENTS,
      run: async (
        user: UserId,
        where: PassageArguments,
      ): Promise<"missing" | "saved"> => {
        const outcome = await removeZoteroPassage(
          user,
          where.grimoireId,
          where.passageId,
        );
        return outcome === "removed" ? "saved" : outcome;
      },
      messages: { missing: t("zotero.settings.unavailable") },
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
