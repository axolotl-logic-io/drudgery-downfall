import { expect, type Page, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import {
  type OpenOptions,
  open,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { MS_PER_DAY, MS_PER_SECOND } from "@/constants/shared/time.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { newSessionCookie } from "@/server/features/accounts/sessions.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { sessions } from "@/server/shared/db/tables/sessions.ts";

const SESSION_DAYS = 30;
const SESSION_MS: number = SESSION_DAYS * MS_PER_DAY;

// The session token that a signed session cookie value holds before the
// dot that starts its signature.
function sessionToken(value: string): string {
  const [token = ""] = decodeURIComponent(value).split(".");
  return token;
}

// Signs the page's browser in as account, without opening a page, with a
// new session that started at signedInAt. A session lasts 30 days, and so
// does its cookie, so for a session that has since ended the browser has
// dropped the cookie: it then holds none.
async function addSession(
  page: Page,
  account: Pick<User, "id">,
  signedInAt: Date = new Date(),
): Promise<void> {
  const { baseURL } = test.info().project.use;
  if (baseURL === undefined) {
    throw new Error("Signing in needs the config's baseURL");
  }
  const cookie = await newSessionCookie(account.id);
  if (cookie === undefined) {
    throw new Error("Signing in needs a saved account");
  }
  const expiresAt = new Date(signedInAt.getTime() + SESSION_MS);
  await getDb()
    .update(sessions)
    .set({ createdAt: signedInAt, expiresAt })
    .where(eq(sessions.token, sessionToken(cookie.value)));
  if (expiresAt.getTime() <= Date.now()) {
    await page.context().clearCookies({ name: SESSION_COOKIE_NAME });
    return;
  }
  await page.context().addCookies([
    {
      name: cookie.name,
      value: cookie.value,
      domain: new URL(baseURL).hostname,
      path: cookie.path ?? "/",
      httpOnly: cookie.httpOnly ?? true,
      secure: cookie.secure ?? true,
      sameSite: "Lax",
      expires: Math.floor(expiresAt.getTime() / MS_PER_SECOND),
    },
  ]);
}

// Signs the page's browser in as account, and opens path, Home by default,
// which a signed-in browser stays on. A test that starts on another page
// passes its path rather than opening Home first: that one page load proves
// the session as well.
async function logIn(
  page: Page,
  account: Pick<User, "id">,
  path = HOME_PATH,
  options: OpenOptions = {},
): Promise<void> {
  await addSession(page, account);
  await open(page, path, options);
  await expect(page).toHaveURL(path);
}

export { addSession, logIn };
