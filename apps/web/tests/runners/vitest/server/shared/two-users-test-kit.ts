// For server tests that one user's data stays closed to another: two users
// side by side in the test database, each with their own data, and the
// account changes those tests make. The setup file (vitest.server-setup.ts)
// deletes both users, and what they own, after the test.

import type { User } from "@/domain/features/accounts/user.ts";
import {
  type TestData,
  testData,
} from "../../../../shared/test-database/data-test-kit.ts";
import { testUser } from "../../../../shared/test-database/user-test-kit.ts";
import { signIn } from "./session-test-kit.ts";

// Two new users and their data. She is signed in; the other user isn't.
interface TwoUsers {
  readonly her: User;
  readonly herData: TestData;
  readonly other: User;
  readonly otherData: TestData;
}

// Two new users of the test's own, with her signed in.
async function twoUsers(): Promise<TwoUsers> {
  const her = await testUser();
  const other = await testUser();
  await signIn(her);
  return { her, herData: testData(her), other, otherData: testData(other) };
}

export { twoUsers };
