import { type JSX, useCallback } from "react";
import { useNotification } from "@/client/hooks/use-notification.ts";
import { Button } from "@/client/shared/ui/button.tsx";

// A button that shows its message in the notification bar when clicked.
function NoticeButton({
  label,
  message,
  error,
}: {
  readonly label: string;
  readonly message: string;
  readonly error: boolean;
}): JSX.Element {
  const show = useNotification();
  const notify = useCallback((): void => {
    show(message, { error });
  }, [show, message, error]);
  return <Button onClick={notify}>{label}</Button>;
}

export { NoticeButton };
