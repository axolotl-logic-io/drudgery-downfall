"use server";

import { z } from "zod";
import { requireUser } from "@/auth/current-user.ts";
import { GRIMOIRE_ID } from "@/ids.ts";
import type { GrimoireActionResult } from "@/shared/contracts/grimoire-action.ts";
import { markTaskPeriod } from "@/streaks/streak-store.ts";
import { HOME_COPY } from "@/ui/copy/home.ts";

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
