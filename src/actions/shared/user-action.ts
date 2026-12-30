import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { recordedAction } from "@/actions/shared/recorded-action.ts";
import { recordRefusedInput, requestedPlace } from "@/actions/shared/requested-action.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ActionName, ActionReason } from "@/domain/features/analytics/usage-event.ts";
import type { ActionProblem, ActionResult, ShownProblem } from "@/domain/shared/action-result.ts";
import type { Translate } from "@/i18n/translate.ts";
import { currentUser, requireUser } from "@/server/features/accounts/current-user.ts";
import type { ActionRecord } from "@/server/features/analytics/record-action.ts";
import { systemNow } from "@/shared/clock.ts";

type MessageKey = Parameters<Translate>[0];

interface InvalidInput extends Pick<ShownProblem, "text" | "field"> {
  readonly reason: ActionReason;
}

type DescribeInvalid = (t: Translate, error: z.ZodError, request: unknown) => InvalidInput;

interface UserActionOptions<Input, Raw> {
  readonly name: ActionName | ((request: unknown) => ActionName);
  readonly schema: z.ZodType<Input, Raw>;
  /** Says that saving failed. */
  readonly failed: MessageKey;
  /** Says what is wrong with a request that the schema refuses. Without it, that is `failed`. */
  readonly invalid?: MessageKey | DescribeInvalid;
  /** Answers someone who is signed out, where a redirect would lose unsaved text. */
  readonly signedOut?: MessageKey;
  /** Counts repeats, such as autosaves, in one row a day. */
  readonly isCombined?: boolean;
}

interface UserActionContext {
  readonly t: Translate;
  readonly user: User;
  readonly record: ActionRecord;
  /** Records why the site refused, and returns the problem to answer with. */
  readonly refuse: (reason: ActionReason, text: string, field?: string) => ShownProblem;
  /** When the request arrived. */
  readonly now: Date;
}

type Run<Input, Result> = (context: UserActionContext, input: Input) => Promise<Result>;

type UserAction<Request, Result = ActionResult> = (request: Request) => Promise<Result>;

function describeInvalid<Input, Raw>(
  t: Translate,
  { invalid, failed }: UserActionOptions<Input, Raw>,
  error: z.ZodError,
  request: unknown,
): InvalidInput {
  if (typeof invalid === "function") {
    return invalid(t, error, request);
  }
  return { text: t(invalid ?? failed), reason: "invalid-input" };
}

function problemOf({ text, field }: Pick<ShownProblem, "text" | "field">): ShownProblem {
  return { kind: "problem", text, ...(field !== undefined && { field }) };
}

async function answerRequest<Input, Raw, Result>(
  request: unknown,
  options: UserActionOptions<Input, Raw>,
  run: Run<Input, Result>,
): Promise<Result | ActionProblem> {
  const now = systemNow();
  const t = await getTranslations();
  const { name, schema, failed, signedOut, isCombined } = options;
  return await recordedAction(
    typeof name === "function" ? name(request) : name,
    async (record): Promise<Result | ActionProblem> => {
      record.at(requestedPlace(request));
      if (isCombined === true) {
        record.combine();
      }
      const input = schema.safeParse(request);
      if (!input.success) {
        const { reason, ...problem } = describeInvalid(t, options, input.error, request);
        recordRefusedInput(record, reason);
        return problemOf(problem);
      }
      function refuse(reason: ActionReason, text: string, field?: string): ShownProblem {
        record.refused(reason);
        return problemOf({ text, ...(field !== undefined && { field }) });
      }
      const user = signedOut === undefined ? await requireUser() : await currentUser();
      if (user === undefined) {
        return refuse("signed-out", t(signedOut ?? failed));
      }
      record.by(user.id);
      return await run({ t, user, record, refuse, now }, input.data);
    },
    t(failed),
  );
}

/**
 * Makes a Server Action for someone who is signed in. It checks the request
 * against the schema, finds the user, and records how the action ended.
 *
 * The browser can send anything, so the schema checks every request. The types
 * catch mistakes in this site's own calls.
 */
function userAction<Input, Raw, Result>(
  options: UserActionOptions<Input, Raw>,
  run: Run<Input, Result>,
): UserAction<Input | Raw, Result | ActionProblem> {
  return (request: Input | Raw) => answerRequest(request, options, run);
}

/** Does the same for a form. The schema checks the form's text fields. */
function userFormAction<Input, Raw, Result>(
  options: UserActionOptions<Input, Raw>,
  run: Run<Input, Result>,
): UserAction<FormData, Result | ActionProblem> {
  return (form: FormData) => answerRequest(draftOf(form), options, run);
}

export type { InvalidInput, UserAction, UserActionContext };
export { userAction, userFormAction };
