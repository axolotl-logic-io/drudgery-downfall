import {
  type TestData,
  testData,
} from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { signIn } from "./session-test-kit.ts";

interface TwoUsers {
  readonly her: User;
  readonly herData: TestData;
  readonly other: User;
  readonly otherData: TestData;
}

async function twoUsers(): Promise<TwoUsers> {
  const her = await testUser();
  const other = await testUser();
  await signIn(her);
  return { her, herData: testData(her), other, otherData: testData(other) };
}

export { twoUsers };
