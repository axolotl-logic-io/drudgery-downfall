"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { nameReason, requestedAction } from "@/actions/shared/requested-action.ts";
import { type InvalidInput, type UserAction, userAction } from "@/actions/shared/user-action.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import { MONSTER_ID } from "@/domain/features/fights/monsters.ts";
import {
  FIGHTER_ID,
  NICKNAME,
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
import { NICKNAME_MAX } from "@/shared/constants/skirmishes.ts";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";

const FIGHT = { monster: MONSTER_ID, nickname: NICKNAME };
const START = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("live"), ...FIGHT, ...SKIRMISH_DURATION_FIELDS }),
  z.object({ mode: z.literal("correspondence"), ...FIGHT }),
]);
const JOIN = z.object({ code: SKIRMISH_CODE, nickname: NICKNAME });
const FIND = z.object({ code: SKIRMISH_CODE });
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

function nicknameProblem(t: Translate, error: z.ZodError, purpose: "start" | "join"): InvalidInput {
  const [issue] = error.issues;
  if (issue?.path[0] !== "nickname") {
    return { text: t(`skirmish.${purpose}Failed`), reason: "invalid-input" };
  }
  return {
    text: t("skirmish.nicknameProblem", { problem: issue.message, purpose, max: NICKNAME_MAX }),
    reason: nameReason(issue.message),
    field: "nickname",
  };
}

const startSkirmishAction: UserAction<z.input<typeof START>, ActionProblem> = userAction(
  {
    name: "skirmish.start",
    schema: START,
    failed: "skirmish.startFailed",
    invalid: (t, error) => nicknameProblem(t, error, "start"),
  },
  async ({ t, user, record, refuse }, fight) => {
    const { monster, nickname } = fight;
    const timer = fight.mode === "live" ? fight : undefined;
    const started = await startSkirmish(user.id, { monster, nickname, timer });
    if (started.kind !== "saved") {
      return refuse("unavailable", t(`skirmish.refused.${started.kind}`));
    }
    record.saved();
    return redirect(skirmishPath(started.code), RedirectType.push);
  },
);

const joinSkirmishAction: UserAction<z.input<typeof JOIN>> = userAction(
  {
    name: "skirmish.join",
    schema: JOIN,
    failed: "skirmish.joinFailed",
    invalid: (t, error) => nicknameProblem(t, error, "join"),
  },
  async ({ t, user, refuse }, request) => {
    const { kind } = await joinSkirmish(user.id, request);
    if (kind !== "saved") {
      return refuse(kind === "missing" ? "missing" : "unavailable", t(`skirmish.refused.${kind}`));
    }
    return { kind };
  },
);

const findSkirmishAction: UserAction<z.input<typeof FIND>, ActionProblem> = userAction(
  {
    name: "skirmish.find",
    schema: FIND,
    failed: "skirmish.findFailed",
    invalid: "skirmish.refused.missing",
  },
  async ({ t, record, refuse }, { code }) => {
    if (!(await hasSkirmish(code))) {
      return refuse("missing", t("skirmish.refused.missing"));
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
