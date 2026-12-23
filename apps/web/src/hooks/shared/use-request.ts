import { useCallback, useTransition } from "react";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { answer } from "@/hooks/shared/answer.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

// Sends a change, after show puts it on the page. Resolves to whether it
// saved, after reporting why when it did not.
type SendRequest = (
  send: () => Promise<ActionResult>,
  show?: () => void,
) => Promise<boolean>;

// Server Actions that answer whether they saved. failed is the problem when
// an answer gives no reason, or when none comes. A notification shows the
// problem, unless onProblem keeps it for a form to show.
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
