"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  type InvalidInput,
  type UserAction,
  userFormAction,
} from "@/actions/shared/user-action.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import type { Translate } from "@/i18n/translate.ts";
import {
  answerCliApproval,
  approveCliDevice,
  DEVICE_LIMIT,
} from "@/server/features/cli/cli-approval-writes.ts";
import {
  CLI_ANSWER_FIELD,
  CLI_ANSWERS,
  CLI_CODE_FIELD,
  CLI_REQUEST_FIELD,
} from "@/shared/constants/cli.ts";

const ANSWER_FORM = z.object({
  [CLI_REQUEST_FIELD]: z.string().default(""),
  [CLI_ANSWER_FIELD]: z.string().optional(),
});
const DEVICE_FORM = z.object({ [CLI_CODE_FIELD]: z.string().trim().min(1) });

const answerCli: UserAction<FormData, ActionProblem> = userFormAction(
  { name: "cli.approve", schema: ANSWER_FORM, failed: "cli.approveFailed" },
  async ({ t, user, record, refuse }, form) => {
    const isApproved = form[CLI_ANSWER_FIELD] === CLI_ANSWERS.approve;
    const address = await answerCliApproval(user.id, form[CLI_REQUEST_FIELD], isApproved);
    if (address === undefined) {
      const next = t.markup("cli.nothingWaitingNext", { command: (chunks) => chunks });
      return refuse("expired-link", `${t("cli.nothingWaiting")} ${next}`);
    }
    if (isApproved) {
      record.saved();
    } else {
      record.refused("declined");
    }
    return redirect(address);
  },
);

async function answerCliAction(_previous: FormState, form: FormData): Promise<FormState> {
  return await answerCli(form);
}

const approveDevice: UserAction<FormData> = userFormAction(
  {
    name: "cli.approve-device",
    schema: DEVICE_FORM,
    failed: "cli.approveFailed",
    invalid: (t: Translate): InvalidInput => ({
      text: t("cli.deviceCodeRequired"),
      reason: "invalid-input",
      field: CLI_CODE_FIELD,
    }),
  },
  async ({ t, user, refuse, now }, form) => {
    const answer = await approveCliDevice(user.id, form[CLI_CODE_FIELD], now);
    if (answer === "limited") {
      return refuse("limited", t("cli.deviceLimited", { minutes: DEVICE_LIMIT.windowMinutes }));
    }
    if (answer === "unknown-code") {
      return refuse("missing", t("cli.deviceCodeUnknown"), CLI_CODE_FIELD);
    }
    return { kind: "saved" };
  },
);

async function approveDeviceAction(_previous: FormState, form: FormData): Promise<FormState> {
  return await approveDevice(form);
}

export { answerCliAction, approveDeviceAction };
