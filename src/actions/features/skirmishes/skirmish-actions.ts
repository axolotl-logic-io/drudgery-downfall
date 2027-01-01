"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { requestedAction } from "@/actions/shared/requested-action.ts";
import { type InvalidInput, type UserAction, userAction } from "@/actions/shared/user-action.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import { MONSTER_ID } from "@/domain/features/fights/monsters.ts";
import {
  FIGHTER_ID,
  SKIRMISH_CODE,
  SKIRMISH_DURATION_FIELDS,
  SKIRMISH_ID,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import type { Translate } from "@/i18n/translate.ts";
import { hasSkirmish } from "@/server/features/skirmishes/skirmish-reads.ts";
import {
  changeSkirmish,
  joinSkirmish,
  startSkirmish,
} from "@/server/features/skirmishes/skirmish-writes.ts";
import { FIGHT_PATH } from "@/shared/constants/routes.ts";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";

const START = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("live"), monster: MONSTER_ID, ...SKIRMISH_DURATION_FIELDS }),
  z.object({ mode: z.literal("correspondence"), monster: MONSTER_ID }),
]);
const WHICH = z.object({ code: SKIRMISH_CODE });
const CHANGE = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.enum(["flee", "undo-flee", "open", "close"]),
    skirmish: SKIRMISH_ID,
  }),
  z.strictObject({ kind: z.literal("remove"), fighter: FIGHTER_ID }),
]);

const CHANGE_ACTIONS = {
  flee: "skirmish.flee",
  "undo-flee": "skirmish.undo-flee",
  open: "skirmish.open",
  close: "skirmish.close",
  remove: "skirmish.remove-fighter",
} as const;

const startSkirmishAction: UserAction<z.input<typeof START>, ActionProblem> = userAction(
  {
    name: "skirmish.start",
    schema: START,
    failed: "skirmish.startFailed",
  },
  async ({ t, user, record, refuse }, fight) => {
    const timer = fight.mode === "live" ? fight : undefined;
    const started = await startSkirmish(user.id, { monster: fight.monster, timer });
    if (started.kind !== "saved") {
      return refuse("unavailable", t(`skirmish.refused.${started.kind}`));
    }
    record.saved();
    return redirect(FIGHT_PATH, RedirectType.push);
  },
);

const joinSkirmishAction: UserAction<z.input<typeof WHICH>> = userAction(
  {
    name: "skirmish.join",
    schema: WHICH,
    failed: "skirmish.joinFailed",
  },
  async ({ t, user, refuse }, { code }) => {
    const { kind } = await joinSkirmish(user.id, code);
    if (kind !== "saved") {
      return refuse(kind === "missing" ? "missing" : "unavailable", t(`skirmish.refused.${kind}`));
    }
    return { kind };
  },
);

const findSkirmishAction: UserAction<z.input<typeof WHICH>, ActionProblem> = userAction(
  {
    name: "skirmish.find",
    schema: WHICH,
    failed: "skirmish.findFailed",
    invalid: (t: Translate): InvalidInput => ({
      text: t("skirmish.refused.missing"),
      reason: "invalid-input",
      field: "code",
    }),
  },
  async ({ t, record, refuse }, { code }) => {
    if (!(await hasSkirmish(code))) {
      return refuse("missing", t("skirmish.refused.missing"), "code");
    }
    record.saved();
    return redirect(skirmishPath(code), RedirectType.push);
  },
);

const changeSkirmishAction: UserAction<z.infer<typeof CHANGE>> = userAction(
  {
    name: (request: unknown): ActionName =>
      requestedAction({ change: request }, CHANGE_ACTIONS, "skirmish.flee"),
    schema: CHANGE,
    failed: "skirmish.changeFailed",
  },
  async ({ t, user, refuse }, change) => {
    if ((await changeSkirmish(user.id, change)).kind === "unavailable") {
      return refuse("unavailable", t("skirmish.changeFailed"));
    }
    return { kind: "saved" };
  },
);

export { changeSkirmishAction, findSkirmishAction, joinSkirmishAction, startSkirmishAction };
