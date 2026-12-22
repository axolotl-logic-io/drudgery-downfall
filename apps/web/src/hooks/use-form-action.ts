import {
  type SubmitEvent,
  startTransition,
  useActionState,
  useCallback,
} from "react";

// Keep the native action available before hydration. For a hydrated form,
// submit its values without resetting the draft after an action result.
function useFormAction<State>(
  action: (previous: Awaited<State>, form: FormData) => Promise<State>,
  initial: Awaited<State>,
): {
  readonly state: Awaited<State>;
  readonly nativeAction: (form: FormData) => void;
  readonly submit: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly pending: boolean;
} {
  const [nativeState, nativeAction] = useActionState(action, initial);
  const [state, dispatch, pending] = useActionState(action, nativeState);
  const submit = useCallback(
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
  return { state, nativeAction, submit, pending };
}

export { useFormAction };
