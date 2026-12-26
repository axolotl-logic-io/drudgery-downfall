import { expect, type Page, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import {
  type OpenOptions,
  open,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { newSessionCookie } from "@/server/features/accounts/sessions.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { sessions } from "@/server/shared/db/tables/sessions.ts";
import { HOME_PATH } from "@/shared/constants/routes.ts";
import { MS_PER_DAY, MS_PER_SECOND } from "@/shared/constants/time.ts";

const SESSION_DAYS = 30;
const SESSION_MS: number = SESSION_DAYS * MS_PER_DAY;

function sessionToken(value: string): string {
  const [token = ""] = decodeURIComponent(value).split(".");
  return token;
}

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
