import { vi } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import type * as currentUserModule from "@/server/features/accounts/current-user.ts";
import { sampleUserId } from "./id-test-kit.ts";

const SIGNED_IN_USER: User = {
  id: sampleUserId("7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d"),
  email: "fox@example.com",
  name: undefined,
  accountState: "signed_up",
  timeZone: "UTC",
  isPrioritizeOn: false,
};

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
