"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { textField } from "@/actions/shared/text-field.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import {
  answerCliApproval,
  approveCliDevice,
  DEVICE_LIMIT,
} from "@/server/features/cli/cli-approval-writes.ts";
import { systemNow } from "@/shared/clock.ts";
import {
  CLI_ANSWER_FIELD,
  CLI_ANSWERS,
  CLI_CODE_FIELD,
  CLI_REQUEST_FIELD,
} from "@/shared/constants/cli.ts";

type AnswerState = FormState<never, "error">;
type DeviceState = FormState<unknown, "invalid" | "error">;

async function answerCliAction(
  _state: AnswerState,
  formData: FormData,
): Promise<AnswerState> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction("cli.approve", async (record): Promise<AnswerState> => {
        const user = await requireUser();
        record.by(user.id);
        const isApproved =
          formData.get(CLI_ANSWER_FIELD) === CLI_ANSWERS.approve;
        const address = await answerCliApproval(
          user.id,
          textField(formData, CLI_REQUEST_FIELD),
          isApproved,
        );
        if (address === undefined) {
          record.refused("expired-link");
          const message = `${t("cli.nothingWaiting")} ${t("cli.nothingWaitingNext")}`;
          return { kind: "error", message };
        }
        if (isApproved) {
          record.saved();
        } else {
          record.refused("declined");
        }
        return redirect(address);
      }),
    (message) => ({ kind: "error", message }),
    t("cli.approveFailed"),
  );
}

async function approveDeviceAction(
  _state: DeviceState,
  formData: FormData,
): Promise<DeviceState> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(
        "cli.approve-device",
        async (record): Promise<DeviceState> => {
          const user = await requireUser();
          record.by(user.id);
          const code = textField(formData, CLI_CODE_FIELD).trim();
          if (code === "") {
            record.refused("invalid-input");
            return { kind: "invalid", message: t("cli.deviceCodeRequired") };
          }
          const answer = await approveCliDevice(user.id, code, systemNow());
          if (answer === "limited") {
            record.refused("limited");
            const minutes = DEVICE_LIMIT.windowMinutes;
            return {
              kind: "error",
              message: t("cli.deviceLimited", { minutes }),
            };
          }
          if (answer === "unknown-code") {
            record.refused("missing");
            return { kind: "invalid", message: t("cli.deviceCodeUnknown") };
          }
          return { kind: "saved" };
        },
      ),
    (message) => ({ kind: "error", message }),
    t("cli.approveFailed"),
  );
}

export { answerCliAction, approveDeviceAction };
