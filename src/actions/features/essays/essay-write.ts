import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { requestedPlace } from "@/actions/shared/requested-action.ts";
import type {
  ActionName,
  ActionReason,
} from "@/domain/features/analytics/usage-event.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import {
  type ActionRecord,
  recordAction,
} from "@/server/features/analytics/record-action.ts";

interface EssayWrite<Input, Result> {
  readonly action: ActionName;
  /** Whether one row a day counts every save. */
  readonly isAutosave: boolean;
  readonly schema: z.ZodType<Input>;
  readonly invalid: (error: z.ZodError) => {
    readonly text: string;
    readonly reason: ActionReason;
  };
  readonly failed: string;
  readonly run: (
    user: UserId,
    input: Input,
    record: ActionRecord,
  ) => Promise<Result>;
}

// Being signed out answers here instead of redirecting, which would lose
// unsaved text.
async function essayWrite<Input, Result>(
  request: unknown,
  {
    action,
    isAutosave,
    schema,
    invalid,
    failed,
    run,
  }: EssayWrite<Input, Result>,
): Promise<Result | ActionProblem> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(action, async (record): Promise<Result | ActionProblem> => {
        record.at(requestedPlace(request));
        if (isAutosave) {
          record.combine();
        }
        const user = await currentUser();
        if (user === undefined) {
          record.refused("signed-out");
          return { kind: "problem", text: t("essay.signedOut") };
        }
        record.by(user.id);
        const input = schema.safeParse(request);
        if (!input.success) {
          const { text, reason } = invalid(input.error);
          record.refused(reason);
          return { kind: "problem", text };
        }
        return await run(user.id, input.data, record);
      }),
    (text): ActionProblem => ({ kind: "problem", text }),
    failed,
  );
}

export { essayWrite };
