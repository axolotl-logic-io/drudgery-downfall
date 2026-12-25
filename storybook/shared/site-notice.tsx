import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { useNotification } from "@/hooks/shared/use-notification.ts";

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
  return (
    <Button
      onClick={(): void => {
        show(message, { error });
      }}
    >
      {label}
    </Button>
  );
}

export { NoticeButton };
