// The account Server Actions, for tests of the forms that call them. Each
// throws until a test gives its answer.
import { vi } from "vitest";
import type { continueSignInAction as continueSignIn } from "@/actions/features/accounts/continue-sign-in-action.ts";
import type { setNameAction as setName } from "@/actions/features/accounts/profile-actions.ts";
import type {
  setTimeZoneAction as setTimeZone,
  signOutAction as signOut,
  signOutEverywhereAction as signOutEverywhere,
} from "@/actions/features/accounts/settings-actions.ts";

function unexpected(name: string): () => never {
  return (): never => {
    throw new Error(`Mock ${name} in this test`);
  };
}

const continueSignInAction = vi.fn<typeof continueSignIn>(
  unexpected("continue sign-in"),
);
const setNameAction = vi.fn<typeof setName>(unexpected("set name"));
const setTimeZoneAction = vi.fn<typeof setTimeZone>(
  unexpected("set time zone"),
);
const signOutAction = vi.fn<typeof signOut>(unexpected("sign out"));
const signOutEverywhereAction = vi.fn<typeof signOutEverywhere>(
  unexpected("sign out everywhere"),
);

export {
  continueSignInAction,
  setNameAction,
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
};
