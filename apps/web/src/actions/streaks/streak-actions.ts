"use server";

import { z } from "zod";
import { requireUser } from "@/server/auth/current-user.ts";
import { markTaskPeriod } from "@/server/writes/streaks/streak-store.ts";
import type { GrimoireActionResult } from "@/shared/domain/grimoires/grimoire-action.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";

const MARK_REQUEST = z.object({
  questId: GRIMOIRE_ID,
  date: z.iso.date(),
  number: z.number().int().positive(),
  done: z.boolean(),
});

async function markTaskPeriodAction(
  request: unknown,
): Promise<GrimoireActionResult> {
  const user = await requireUser();
  const change = MARK_REQUEST.safeParse(request).data;
  if (
    change === undefined ||
    !(await markTaskPeriod(user.id, change.questId, change))
  ) {
    return { kind: "problem", text: HOME_COPY.markUnavailable };
  }
  return { kind: "saved" };
}

export { markTaskPeriodAction };
