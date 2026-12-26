import { useCallback, useTransition } from "react";
import { answer } from "@/client/shared/answer.ts";
import { useNotification } from "@/client/shared/use-notification.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";

type SendRequest = (
  send: () => Promise<ActionResult>,
  show?: () => void,
) => Promise<boolean>;

function useRequest(
  failed: string,
  onProblem?: (problem: string | undefined) => void,
): {
  readonly busy: boolean;
  readonly request: SendRequest;
} {
  const [busy, start] = useTransition();
  const notify = useNotification();
  const request = useCallback<SendRequest>(
    (send, show) =>
      new Promise<boolean>((resolve) => {
        const tell =
          onProblem ??
          ((problem: string | undefined): void => {
            notify(problem, { error: true });
          });
        tell(undefined);
        start(async () => {
          show?.();
          const result = await answer(send, failed, () => {
            resolve(false);
          });
          if (result.kind === "problem") {
            tell(result.text);
          }
          resolve(result.kind === "saved");
        });
      }),
    [failed, notify, onProblem],
  );
  return { busy, request };
}

export { useRequest };
