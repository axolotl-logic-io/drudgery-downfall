import { cacheLife } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@/domain/features/accounts/user.ts";
import {
  requestedDestination,
  signInPath,
} from "@/server/features/accounts/local-path.ts";
import { sessionUser } from "@/server/features/accounts/sessions.ts";
import { tagUserRead } from "@/server/shared/db/read-cache.ts";

async function currentUser(): Promise<User | undefined> {
  "use cache: private";
  cacheLife("default");
  const user = await sessionUser();
  if (user !== undefined) {
    tagUserRead(user.id);
  }
  return user;
}

async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (user === undefined) {
    redirect(signInPath(requestedDestination(await headers())));
  }
  return user;
}

export { currentUser, requireUser };
