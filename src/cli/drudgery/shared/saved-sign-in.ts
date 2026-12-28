import {
  mkdir,
  open,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import { settingsFolder } from "#src/cli/drudgery/shared/settings.ts";
import { systemNowMs } from "#src/shared/clock.ts";

const SIGN_IN = z.object({
  accessToken: z.string(),
  accessEndsAtMs: z.number(),
  refreshToken: z.string(),
});
type SignIn = Readonly<z.infer<typeof SIGN_IN>>;

// One sign-in for each site.
const SIGN_INS = z.record(z.string(), SIGN_IN);

// Only this computer account can read them.
const FILE_MODE = 0o600;
const FOLDER_MODE = 0o700;

const LOCK_CHECK_MS = 100;
// Longer than a refresh can take, so the command that held the lock is gone.
const LOCK_LASTS_MS = 40_000;

function signInFile(): string {
  return join(settingsFolder(), "sign-in.json");
}

function hasCode(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code;
}

async function savedText(): Promise<string> {
  try {
    return await readFile(signInFile(), "utf8");
  } catch (error) {
    if (hasCode(error, "ENOENT")) {
      return "{}";
    }
    throw error;
  }
}

async function readSignIns(): Promise<z.infer<typeof SIGN_INS>> {
  const text = await savedText();
  try {
    return SIGN_INS.parse(JSON.parse(text));
  } catch {
    // A damaged file can't sign anyone in. The next sign-in replaces it.
    return {};
  }
}

async function readSignIn(origin: string): Promise<SignIn | undefined> {
  return (await readSignIns())[origin];
}

/** Saves a site's sign-in, or removes it. Needs the lock. */
async function saveSignIn(
  origin: string,
  signIn: SignIn | undefined,
): Promise<void> {
  const others = Object.entries(await readSignIns()).filter(
    ([site]) => site !== origin,
  );
  const kept = signIn === undefined ? others : [...others, [origin, signIn]];
  // The file changes in one step, so a command that stops can't damage it.
  const next = `${signInFile()}.next`;
  await rm(next, { force: true });
  await writeFile(next, `${JSON.stringify(Object.fromEntries(kept))}\n`, {
    mode: FILE_MODE,
  });
  await rename(next, signInFile());
}

async function lockAgeMs(lock: string): Promise<number> {
  try {
    return systemNowMs() - (await stat(lock)).mtimeMs;
  } catch (error) {
    if (hasCode(error, "ENOENT")) {
      return 0;
    }
    throw error;
  }
}

async function takeLock(lock: string): Promise<void> {
  try {
    const file = await open(lock, "wx", FILE_MODE);
    await file.close();
    return;
  } catch (error) {
    if (!hasCode(error, "EEXIST")) {
      throw error;
    }
  }
  if ((await lockAgeMs(lock)) > LOCK_LASTS_MS) {
    await rm(lock, { force: true });
  } else {
    await wait(LOCK_CHECK_MS);
  }
  await takeLock(lock);
}

/**
 * Runs alone among the commands on this computer. Each refresh token works
 * once, and using one twice would end the sign-in.
 */
async function withSignInLock<T>(run: () => Promise<T>): Promise<T> {
  await mkdir(settingsFolder(), { recursive: true, mode: FOLDER_MODE });
  const lock = `${signInFile()}.lock`;
  await takeLock(lock);
  try {
    return await run();
  } finally {
    await rm(lock, { force: true });
  }
}

export type { SignIn };
export { readSignIn, saveSignIn, withSignInLock };
