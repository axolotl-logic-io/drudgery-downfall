import {
  type ComponentProps,
  type SubmitEvent,
  startTransition,
  useActionState,
} from "react";
import { attempt } from "@/client/shared/attempt.ts";
import { useIsHydrated } from "@/client/shared/use-hydrated.ts";
import { useActionStart } from "@/client/shared/use-notification.ts";

function useFormAction<State>(
  action: (previous: Awaited<State>, form: FormData) => Promise<State>,
  initial: Awaited<State>,
  failed: (previous: Awaited<State>) => Awaited<State>,
): {
  readonly state: Awaited<State>;
  readonly form: Pick<ComponentProps<"form">, "action" | "onSubmit">;
  readonly busy: boolean;
} {
  const startAction = useActionStart();
  async function submit(
    previous: Awaited<State>,
    form: FormData,
  ): Promise<Awaited<State>> {
    const result = await attempt(() => action(previous, form));
    return result === "failed" ? failed(previous) : result;
  }
  const send: (previous: Awaited<State>, form: FormData) => Promise<State> =
    useIsHydrated() ? submit : action;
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
  return { state, form: { action: dispatch, onSubmit }, busy };
}

export { useFormAction };
