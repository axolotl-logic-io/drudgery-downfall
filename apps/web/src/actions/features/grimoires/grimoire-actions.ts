"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  GRIMOIRE_NAME_MAX_LENGTH,
  STARTING_CONTEXT_MAX_LENGTH,
} from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_STATUS_COPY } from "@/copy/features/grimoires/grimoire-status.ts";
import {
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { STARTING_CONTEXT } from "@/domain/features/grimoires/grimoire-starting-context.ts";
import { GRIMOIRE_STATUS } from "@/domain/features/grimoires/grimoire-status.ts";
import { GRIMOIRE_TEMPLATE_ID } from "@/domain/features/grimoires/grimoire-template.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  changeGrimoireStatus,
  startGrimoire,
} from "@/server/features/grimoires/grimoire-writes.ts";
import { checkGrimoireName } from "@/util/features/grimoires/grimoire-name.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const START_REQUEST = z.object({
  submissionId: z.uuid(),
  name: z.string(),
  motivation: STARTING_CONTEXT,
  templateId: GRIMOIRE_TEMPLATE_ID,
});
const STATUS_REQUEST = z.object({
  questId: GRIMOIRE_ID,
  status: GRIMOIRE_STATUS,
});

// Starts a new quest with its name and the user's optional Why, saved as
// the quest's starting context, and opens the saved quest. A repeated
// submission cannot start another quest.
async function startGrimoireAction(request: unknown): Promise<string> {
  const user = await requireUser();
  const parsed = START_REQUEST.safeParse(request);
  if (!parsed.success) {
    if (parsed.error.issues.some(({ path }) => path[0] === "templateId")) {
      return NEW_GRIMOIRE_COPY.invalidTemplate;
    }
    if (
      parsed.error.issues.some(
        ({ code, path }) => code === "custom" && path[0] === "motivation",
      )
    ) {
      return NEW_GRIMOIRE_COPY.motivationTooLong(STARTING_CONTEXT_MAX_LENGTH);
    }
    return NEW_GRIMOIRE_COPY.invalid;
  }
  const { submissionId, name, motivation, templateId } = parsed.data;
  const checked = checkGrimoireName(name);
  if (checked.kind !== "named") {
    return GRIMOIRES_COPY.nameProblem(checked.kind, GRIMOIRE_NAME_MAX_LENGTH);
  }
  const quest = await startGrimoire(user.id, checked.name, {
    submissionId,
    templateId,
    startingContext: motivation,
  });
  if (quest === undefined) {
    return NEW_GRIMOIRE_COPY.failed;
  }
  return redirect(grimoirePath(quest.id), RedirectType.push);
}

// Returns the reason a change was refused, or undefined when it saved.
async function changeGrimoireStatusAction(
  request: unknown,
): Promise<string | undefined> {
  const user = await requireUser();
  const input = STATUS_REQUEST.safeParse(request);
  if (!input.success) {
    return GRIMOIRE_STATUS_COPY.failed;
  }
  const { questId, status } = input.data;
  return await refuseAppError(
    async (): Promise<string | undefined> => {
      if ((await changeGrimoireStatus(user.id, questId, status)) === "saved") {
        return undefined;
      }
      return GRIMOIRE_STATUS_COPY.failed;
    },
    (message) => message,
  );
}

export { changeGrimoireStatusAction, startGrimoireAction };
