import { type JSX, useCallback } from "react";
import { Button } from "@/components/base/button.tsx";
import { useNotification } from "@/hooks/shared/use-notification.ts";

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
