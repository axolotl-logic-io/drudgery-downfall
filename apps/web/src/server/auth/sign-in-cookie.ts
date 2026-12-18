// The cookie that signs the browser in as a user. The session secret is read
// here, so the action that sets the cookie never imports the environment.

import {
  type SessionUser,
  sessionCookie,
} from "@/server/auth/session-token.ts";
import { readSessionSecret } from "@/server/infrastructure/env.ts";

// The cookie for a session signed in at now, signed with the session secret.
function signInCookie(
  user: SessionUser,
  now: Date,
): ReturnType<typeof sessionCookie> {
  return sessionCookie(user, readSessionSecret(), now);
}

export { signInCookie };
