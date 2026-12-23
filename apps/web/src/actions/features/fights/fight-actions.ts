"use server";

import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { FIGHT_ID } from "@/domain/features/fights/fight.ts";
import { MONSTER_ID } from "@/domain/features/fights/monsters.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";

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

async function changeFightAction(request: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const change = CHANGE.safeParse(request).data;
  if (change === undefined) {
    return { kind: "problem", text: FIGHTS_COPY.unavailable };
  }
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      if ((await changeFight(user.id, change)) === "unavailable") {
        return { kind: "problem", text: FIGHTS_COPY.unavailable };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
  );
}

export { changeFightAction };
