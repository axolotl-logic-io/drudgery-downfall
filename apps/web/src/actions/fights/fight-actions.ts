"use server";

import { z } from "zod";
import { requireUser } from "@/auth/current-user.ts";
import { FIGHT_ID } from "@/fights/fight.ts";
import { MONSTER_ID } from "@/fights/monsters.ts";
import { changeFight } from "@/health/health-store.ts";
import type { GrimoireActionResult } from "@/shared/contracts/grimoire-action.ts";
import { FIGHTS_COPY } from "@/ui/copy/fights.ts";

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
