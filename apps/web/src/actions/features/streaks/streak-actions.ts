"use server";

import { z } from "zod";
import { savedPassageChange } from "@/actions/features/passages/saved-passage-change.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import type { GrimoireActionResult } from "@/domain/features/grimoires/grimoire-action.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";

const MARK_REQUEST = z.object({
  questId: GRIMOIRE_ID,
  date: z.iso.date(),
  number: z.number().int().positive(),
  done: z.boolean(),
});

async function markTaskPeriodAction(
  request: unknown,
): Promise<GrimoireActionResult<SavedPassageChange>> {
  const user = await requireUser();
  const mark = MARK_REQUEST.safeParse(request).data;
  if (mark === undefined) {
    return { kind: "problem", text: HOME_COPY.markUnavailable };
  }
  const { questId } = mark;
  const marked = await markTaskPeriod(user.id, questId, mark);
  if (marked.result === "unavailable") {
    return { kind: "problem", text: HOME_COPY.markUnavailable };
  }
  if (marked.change === undefined) {
    return { kind: "saved" };
  }
  const { listId, version } = marked.change;
  return savedPassageChange({ questId, listId }, version);
}

export { markTaskPeriodAction };
