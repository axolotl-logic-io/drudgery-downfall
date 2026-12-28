import { type JSX, useCallback } from "react";
import { reportAsyncEventFailure } from "@/client/base/async-event.ts";
import { Button } from "@/client/base/button.tsx";
import { useFormAction } from "@/client/shared/use-form-action.ts";
import { useNotification } from "@/client/shared/use-notification.ts";
import { useRequest } from "@/client/shared/use-request.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";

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

type Send = () => Promise<ActionResult>;

function RequestExample({
  label,
  send,
}: {
  readonly label: string;
  readonly send: Send;
}): JSX.Element {
  const { request } = useRequest(label);
  const start = useCallback((): void => {
    reportAsyncEventFailure(request(send));
  }, [request, send]);
  return <Button onClick={start}>{label}</Button>;
}

function FormExample({
  label,
  send,
}: {
  readonly label: string;
  readonly send: Send;
}): JSX.Element {
  const { form } = useFormAction<ActionResult>(
    send,
    { kind: "saved" },
    (previous) => previous,
  );
  return (
    <form {...form}>
      <Button type="submit">{label}</Button>
    </form>
  );
}

export { FormExample, NotificationExample, RequestExample, Requester };
