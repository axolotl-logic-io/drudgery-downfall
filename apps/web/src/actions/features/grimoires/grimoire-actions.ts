"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { STARTING_CONTEXT_MAX } from "@/constants/features/grimoires/grimoires.ts";
import {
  GRIMOIRE_COPY,
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import { STARTING_CONTEXT } from "@/domain/features/grimoires/grimoire-starting-context.ts";
import { GRIMOIRE_STATUS } from "@/domain/features/grimoires/grimoire-status.ts";
import type { StartGrimoireProblem } from "@/domain/features/grimoires/start-grimoire.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  changeGrimoireStatus,
  startGrimoire,
} from "@/server/features/grimoires/grimoire-writes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const START_REQUEST = z.object({
  submissionId: z.uuid(),
  name: z.string(),
  motivation: STARTING_CONTEXT,
});
const STATUS_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  status: GRIMOIRE_STATUS,
});

// Starts a new grimoire with its name and the user's optional Why, saved as the
// grimoire's starting context, and opens the saved grimoire. A repeated
// submission cannot start another grimoire.
async function startGrimoireAction(
  request: unknown,
): Promise<StartGrimoireProblem> {
  return await refuseAppError(
    async (): Promise<StartGrimoireProblem> => {
      const user = await requireUser();
      const parsed = START_REQUEST.safeParse(request);
      if (!parsed.success) {
        if (parsed.error.issues[0]?.path[0] === "motivation") {
          return {
            kind: "problem",
            text: NEW_GRIMOIRE_COPY.motivationTooLong(STARTING_CONTEXT_MAX),
            field: "motivation",
          };
        }
        return { kind: "problem", text: NEW_GRIMOIRE_COPY.invalid };
      }
      const { submissionId, name, motivation } = parsed.data;
      const checked = GRIMOIRE_NAME.safeParse(name);
      if (!checked.success) {
        return {
          kind: "problem",
          text: GRIMOIRES_COPY.nameProblem(checked.error.issues[0]?.message),
          field: "name",
        };
      }
      const grimoire = await startGrimoire(user.id, checked.data, {
        submissionId,
        startingContext: motivation,
      });
      if (grimoire === undefined) {
        return { kind: "problem", text: NEW_GRIMOIRE_COPY.failed };
      }
      return redirect(grimoirePath(grimoire.id), RedirectType.push);
    },
    (text) => ({ kind: "problem", text }),
  );
}

// Deletes or restores a grimoire.
async function changeGrimoireStatusAction(
  request: unknown,
): Promise<ActionResult> {
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      const change = STATUS_REQUEST.safeParse(request).data;
      if (
        change === undefined ||
        (await changeGrimoireStatus(
          user.id,
          change.grimoireId,
          change.status,
        )) !== "saved"
      ) {
        return { kind: "problem", text: GRIMOIRE_COPY.unavailable };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
  );
}

export { changeGrimoireStatusAction, startGrimoireAction };
