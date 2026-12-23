import { unstable_rethrow } from "next/navigation";
import { useCallback, useTransition } from "react";
import { useNotification } from "@/hooks/shared/use-notification.ts";

// Sends a change, after show puts it on the page. Resolves to whether it
// saved, after notifying why when it did not.
type SendRequest = (
  send: () => Promise<{ readonly ok: boolean; readonly message?: string }>,
  show?: () => void,
) => Promise<boolean>;

// Server Actions that answer whether they saved. failed is what the page
// says when an answer gives no reason, or when none comes, such as when the
// connection drops.
function useRequest(failed: string): {
  readonly busy: boolean;
  readonly request: SendRequest;
} {
  const [busy, start] = useTransition();
  const notify = useNotification();
  const request = useCallback<SendRequest>(
    (send, show) =>
      new Promise<boolean>((resolve) => {
        notify(undefined);
        start(async () => {
          show?.();
          try {
            const { ok, message } = await send();
            if (!ok) {
              notify(message ?? failed, { error: true });
            }
            resolve(ok);
          } catch (error) {
            resolve(false);
            // Next answers with an error too, such as a redirect to sign in.
            unstable_rethrow(error);
            notify(failed, { error: true });
          }
        });
      }),
    [failed, notify],
  );
  return { busy, request };
}

export { useRequest };
