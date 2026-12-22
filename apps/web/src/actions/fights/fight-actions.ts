"use server";

import { z } from "zod";
import { requireUser } from "@/server/auth/current-user.ts";
import { changeFight } from "@/server/reads/health/health-store.ts";
import { FIGHT_ID } from "@/shared/domain/fights/fight.ts";
import { MONSTER_ID } from "@/shared/domain/fights/monsters.ts";
import type { GrimoireActionResult } from "@/shared/domain/grimoires/grimoire-action.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";

const CHANGE = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("start"),
    monster: MONSTER_ID,
  }),
  z.strictObject({
    kind: z.enum(["flee", "undo-flee"]),
    fight: FIGHT_ID,
  }),
]);

async function changeFightAction(
  request: unknown,
): Promise<GrimoireActionResult> {
  const change = CHANGE.safeParse(request).data;
  const user = await requireUser();
  if (change === undefined || !(await changeFight(user.id, change))) {
    return { kind: "problem", text: FIGHTS_COPY.unavailable };
  }
  return { kind: "saved" };
}

export { changeFightAction };
