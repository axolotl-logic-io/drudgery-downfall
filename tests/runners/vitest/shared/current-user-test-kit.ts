// For tests of pages, Server Actions and routes: a stand-in for
// current-user.ts, which a test file mounts with
//   vi.mock("@/server/features/accounts/current-user.ts", () =>
//     import("<path to tests/shared>/current-user-test-kit.ts"));
// and resets with signInAs(SIGNED_IN_USER) before each test. Both functions
// answer with the user it signed in; signOut() leaves currentUser answering
// undefined and requireUser throwing, as the real one redirects.

import { vi } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import type * as currentUserModule from "@/server/features/accounts/current-user.ts";
import { sampleUserId } from "./id-test-kit.ts";

// The signed-in user for browser tests.
const SIGNED_IN_USER: User = {
  id: sampleUserId("7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d"),
  email: "fox@example.com",
  role: "user",
  name: undefined,
  accountState: "signed_up",
  timeZone: "UTC",
};

// What requireUser throws for a signed-out request, as redirect() would.
const SIGNED_OUT_REDIRECT = "NEXT_REDIRECT to the sign-in page";

const currentUser = vi.fn<typeof currentUserModule.currentUser>();
const requireUser = vi.fn<typeof currentUserModule.requireUser>();

function signInAs(user: User): void {
  currentUser.mockResolvedValue(user);
  requireUser.mockResolvedValue(user);
}

function signOut(): void {
  currentUser.mockResolvedValue(undefined);
  requireUser.mockRejectedValue(new Error(SIGNED_OUT_REDIRECT));
}

export { currentUser, requireUser, SIGNED_IN_USER, signInAs, signOut };
