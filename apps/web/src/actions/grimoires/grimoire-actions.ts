"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/auth/current-user.ts";
import { AppError } from "@/errors/app-error.ts";
import {
  checkGrimoireName,
  GRIMOIRE_NAME_MAX_LENGTH,
} from "@/grimoires/grimoire-name.ts";
import { GRIMOIRE_TEMPLATE_ID } from "@/grimoires/grimoire-template.ts";
import { changeGrimoireStatus, startGrimoire } from "@/grimoires/store.ts";
import { GRIMOIRE_ID } from "@/ids.ts";
import { grimoirePath } from "@/routes.ts";
import { GRIMOIRE_STATUS } from "@/shared/domain/grimoires/grimoire-status.ts";
import { GRIMOIRE_STATUS_COPY } from "@/ui/copy/grimoire-status.ts";
import { NEW_GRIMOIRE_COPY } from "@/ui/copy/grimoires.ts";

const START_REQUEST = z.object({
  submissionId: z.uuid(),
  name: z.string(),
  motivation: z.string().trim().default(""),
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
    return NEW_GRIMOIRE_COPY.invalid;
  }
  const { submissionId, name, motivation, templateId } = parsed.data;
  const checked = checkGrimoireName(name);
  if (checked.kind !== "named") {
    return NEW_GRIMOIRE_COPY.nameProblem(
      checked.kind,
      GRIMOIRE_NAME_MAX_LENGTH,
    );
  }
  const quest = await startGrimoire(user.id, checked.name, {
    submissionId,
    templateId,
    startingContext: motivation,
  });
  if (quest === undefined) {
    return NEW_GRIMOIRE_COPY.failed;
  }
  redirect(grimoirePath(quest.id), RedirectType.push);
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
  try {
    if (await changeGrimoireStatus(user.id, questId, status)) {
      return undefined;
    }
    return GRIMOIRE_STATUS_COPY.failed;
  } catch (error) {
    if (error instanceof AppError) {
      return error.message;
    }
    throw error;
  }
}

export { changeGrimoireStatusAction, startGrimoireAction };
