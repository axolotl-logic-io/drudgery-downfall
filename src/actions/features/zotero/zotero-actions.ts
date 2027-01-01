"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { nameTaken } from "@/actions/features/passages/passage-name-problem.ts";
import { requestedAction } from "@/actions/shared/requested-action.ts";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { REFERENCE_CHANGE, type ReferenceChange } from "@/domain/features/zotero/zotero.ts";
import { GOAL_ID, type UserId } from "@/domain/shared/ids.ts";
import {
  moveZoteroPassage,
  removeZoteroPassage,
} from "@/server/features/zotero/zotero-passage-writes.ts";
import {
  editZoteroReference,
  moveZoteroReference,
} from "@/server/features/zotero/zotero-reference-writes.ts";
import { syncZoteroPassage } from "@/server/features/zotero/zotero-sync.ts";
import { MOST_ZOTERO_OBJECTS } from "@/shared/constants/zotero.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";

const PASSAGE_REQUEST = z.object({
  goalId: GOAL_ID,
  passageId: PASSAGE_ID,
});

type PassageRequest = z.infer<typeof PASSAGE_REQUEST>;

const MOVE_REQUEST = PASSAGE_REQUEST.extend({ destination: GOAL_ID });

const REFERENCE_REQUEST = PASSAGE_REQUEST.extend({ change: REFERENCE_CHANGE });

type ReferenceRequest = z.infer<typeof REFERENCE_REQUEST>;

const REFERENCE_ACTIONS: Readonly<Record<ReferenceChange["kind"], ActionName>> = {
  mark: "zotero.mark-reference",
  bury: "zotero.bury-reference",
  move: "zotero.move-reference",
};

const syncZoteroPassageAction: UserAction<PassageRequest> = userAction(
  {
    name: "zotero.sync",
    schema: PASSAGE_REQUEST,
    failed: "zotero.problems.site-fault",
    invalid: "zotero.settings.unavailable",
  },
  async ({ t, user, refuse }, { goalId, passageId }) => {
    const { kind } = await syncZoteroPassage(user.id, goalId, passageId);
    switch (kind) {
      case "saved":
        return { kind: "saved" };
      case "missing":
        return refuse(kind, t("zotero.settings.unavailable"));
      case "already-syncing":
        return refuse(kind, t("zotero.list.alreadySyncing"));
      default:
        return refuse(kind, t(`zotero.problems.${kind}`, { max: MOST_ZOTERO_OBJECTS }));
    }
  },
);

function changeReference(
  user: UserId,
  { change, ...place }: ReferenceRequest,
): ReturnType<typeof editZoteroReference> {
  const where = { ...place, referenceId: change.id };
  switch (change.kind) {
    case "mark":
      return editZoteroReference(user, where, { checked: change.checked });
    case "bury":
      return editZoteroReference(user, where, { buried: change.buried });
    default:
      return moveZoteroReference(user, where, change.before);
  }
}

const changeZoteroReferenceAction: UserAction<
  PassageRequest & { readonly change: ReferenceChange }
> = userAction(
  {
    name: (request: unknown): ActionName =>
      requestedAction(request, REFERENCE_ACTIONS, "zotero.mark-reference"),
    schema: REFERENCE_REQUEST,
    failed: "zotero.list.changeFailed",
    invalid: "zotero.settings.unavailable",
  },
  async ({ t, user, refuse }, request) => {
    const { kind } = await changeReference(user.id, request);
    switch (kind) {
      case "missing":
        return refuse(kind, t("zotero.list.referenceGone"));
      case "closed":
        return refuse(kind, t("zotero.list.marksClosed"));
      default:
        return { kind: "saved" };
    }
  },
);

const removeZoteroPassageAction: UserAction<PassageRequest> = userAction(
  {
    name: "zotero.remove-list",
    schema: PASSAGE_REQUEST,
    failed: "passages.removeFailed",
    invalid: "zotero.settings.unavailable",
  },
  async ({ t, user, record, refuse }, { goalId, passageId }) => {
    if ((await removeZoteroPassage(user.id, goalId, passageId)).kind === "missing") {
      return refuse("missing", t("zotero.settings.unavailable"));
    }
    record.saved();
    return redirect(goalPath(goalId));
  },
);

const moveZoteroPassageAction: UserAction<z.infer<typeof MOVE_REQUEST>> = userAction(
  {
    name: "zotero.move-list",
    schema: MOVE_REQUEST,
    failed: "partMove.failed",
    invalid: "zotero.settings.unavailable",
  },
  async ({ t, user, record, refuse }, move) => {
    const moved = await moveZoteroPassage(user.id, move);
    switch (moved.kind) {
      case "name-taken":
        return refuse(moved.kind, nameTaken(t, moved));
      case "missing":
        return refuse(moved.kind, t("partMove.unavailable"));
      case "unchanged":
        return refuse(moved.kind, t("passages.changeProblems.unchanged"));
      default:
        record.saved();
        return redirect(goalPath(move.destination, move.passageId));
    }
  },
);

export {
  changeZoteroReferenceAction,
  moveZoteroPassageAction,
  removeZoteroPassageAction,
  syncZoteroPassageAction,
};
