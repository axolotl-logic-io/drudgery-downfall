import { type JSX, useCallback } from "react";
import { Button } from "@/components/base/button.tsx";
import { useNotification } from "@/hooks/shared/use-notification.ts";

function NotificationExample({
  saveLabel,
  saved,
  undone,
  undoLabel,
  following,
}: {
  readonly saveLabel: string;
  readonly saved: string;
  readonly undone: string;
  readonly undoLabel: string;
  readonly following: string;
}): JSX.Element {
  const show = useNotification();

  const save = useCallback((): void => {
    show(saved, {
      action: {
        label: undoLabel,
        run: (): void => {
          show(undone);
        },
      },
    });
  }, [show, saved, undoLabel, undone]);
  return (
    <main tabIndex={-1}>
      <Button onClick={save}>{saveLabel}</Button>
      <p>{following}</p>
    </main>
  );
}

// A control whose request is answered later, through the show that it had then.
function Requester({
  label,
  onRequest,
}: {
  readonly label: string;
  readonly onRequest: (show: ReturnType<typeof useNotification>) => void;
}): JSX.Element {
  const show = useNotification();
  const request = useCallback((): void => {
    onRequest(show);
  }, [onRequest, show]);
  return <Button onClick={request}>{label}</Button>;
}

export { NotificationExample, Requester };
