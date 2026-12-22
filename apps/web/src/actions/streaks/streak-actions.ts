"use server";

import { z } from "zod";
import { HOME_COPY } from "@/copy/home.ts";
import type { GrimoireActionResult } from "@/domain/grimoires/grimoire-action.ts";
import { GRIMOIRE_ID } from "@/domain/ids.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { markTaskPeriod } from "@/server/db/features/streaks/streak-writes.ts";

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
    (await markTaskPeriod(user.id, change.questId, change)) === "unavailable"
  ) {
    return { kind: "problem", text: HOME_COPY.markUnavailable };
  }
  return { kind: "saved" };
}

export { markTaskPeriodAction };
