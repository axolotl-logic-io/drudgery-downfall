import { unstable_rethrow } from "next/navigation";
import {
  type ComponentProps,
  type SubmitEvent,
  startTransition,
  useActionState,
  useCallback,
} from "react";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";

// A form's Server Action. Spread form on the <form>: it sends the action
// itself before hydration, and after that submits without resetting, so what
// the user entered stays. failed gives the state to show when a request gets
// no answer, such as when the connection drops.
function useFormAction<State>(
  action: (previous: Awaited<State>, form: FormData) => Promise<State>,
  initial: Awaited<State>,
  failed: (previous: Awaited<State>) => Awaited<State>,
): {
  readonly state: Awaited<State>;
  readonly form: Pick<ComponentProps<"form">, "action" | "onSubmit">;
  readonly pending: boolean;
} {
  async function attempt(
    previous: Awaited<State>,
    form: FormData,
  ): Promise<Awaited<State>> {
    try {
      return await action(previous, form);
    } catch (error) {
      // Next answers with an error too, such as a redirect.
      unstable_rethrow(error);
      return failed(previous);
    }
  }
  // Only the Server Action itself can be sent without scripts.
  let send: (previous: Awaited<State>, form: FormData) => Promise<State> =
    action;
  if (useIsHydrated()) {
    send = attempt;
  }
  const [state, dispatch, pending] = useActionState(send, initial);
  const onSubmit = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      const data = new FormData(
        event.currentTarget,
        event.nativeEvent.submitter,
      );
      startTransition(() => {
        dispatch(data);
      });
    },
    [dispatch],
  );
  return { state, form: { action: dispatch, onSubmit }, pending };
}

export { useFormAction };
