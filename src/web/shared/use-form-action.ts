import {
  type ComponentProps,
  type SubmitEvent,
  startTransition,
  useActionState,
  useState,
} from "react";
import { useIsHydrated } from "@/web/base/use-hydrated.ts";
import { attempt } from "@/web/shared/attempt.ts";
import { useActionStart, useNotification } from "@/web/shared/use-notification.ts";

/**
 * Runs a form that also works before JavaScript loads. `failed` makes the state
 * for an action that got no answer, and `problemOf` finds the problem that
 * belongs to no field. That problem becomes a notification.
 *
 * Without JavaScript, the site answers with a new page, which has no
 * notification. Then the problem comes back as `formProblem`, to show in the
 * form. It goes away when the person sends the form again. This works only if
 * `action` is the Server Action itself. A function around it waits for
 * JavaScript, and then needs no `formProblem`.
 */
function useFormAction<State>(
  action: (previous: Awaited<State>, form: FormData) => Promise<State>,
  initial: Awaited<State>,
  failed: (previous: Awaited<State>) => Awaited<State>,
  problemOf: (state: Awaited<State>) => string | undefined,
): {
  readonly state: Awaited<State>;
  readonly form: Pick<ComponentProps<"form">, "action" | "onSubmit">;
  readonly busy: boolean;
  readonly formProblem: string | undefined;
} {
  const notify = useNotification();
  const [hasSent, setHasSent] = useState(false);
  const startAction = useActionStart();
  async function submit(previous: Awaited<State>, form: FormData): Promise<Awaited<State>> {
    setHasSent(true);
    const result = await attempt(() => action(previous, form));
    const next = result === "failed" ? failed(previous) : result;
    const problem = problemOf(next);
    if (problem !== undefined) {
      notify(problem, { error: true });
    }
    return next;
  }
  const send: (previous: Awaited<State>, form: FormData) => Promise<State> = useIsHydrated()
    ? submit
    : action;
  const [state, dispatch, busy] = useActionState(send, initial);
  function onSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) {
      return;
    }
    const data = new FormData(event.currentTarget, event.nativeEvent.submitter);
    startAction();
    startTransition(() => {
      dispatch(data);
    });
  }
  return {
    state,
    form: { action: dispatch, onSubmit },
    busy,
    formProblem: hasSent || busy ? undefined : problemOf(state),
  };
}

export { useFormAction };
