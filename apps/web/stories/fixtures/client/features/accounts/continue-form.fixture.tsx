import type { JSX } from "react";
import { ContinueForm } from "@/client/features/accounts/continue-form.tsx";

function signUpWithDestinationFixture(
  timeZones: readonly string[],
): JSX.Element {
  return (
    <ContinueForm
      token="verification"
      destination="/library"
      signup={true}
      timeZones={timeZones}
    />
  );
}

function signInFixture(timeZones: readonly string[]): JSX.Element {
  return (
    <ContinueForm
      token="login"
      destination={undefined}
      signup={false}
      timeZones={timeZones}
    />
  );
}

function signUpFixture(timeZones: readonly string[]): JSX.Element {
  return (
    <ContinueForm
      token="verification"
      destination={undefined}
      signup={true}
      timeZones={timeZones}
    />
  );
}

export { signInFixture, signUpFixture, signUpWithDestinationFixture };
