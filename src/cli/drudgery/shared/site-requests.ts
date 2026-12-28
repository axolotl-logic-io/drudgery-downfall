import type { z } from "zod";
import { CommandError } from "#src/cli/drudgery/base/command.ts";
import { siteOrigin } from "#src/cli/drudgery/shared/settings.ts";
import {
  accessToken,
  SIGNED_OUT,
} from "#src/cli/drudgery/shared/sign-in-server.ts";
import {
  CLI_PROBLEM_ANSWER,
  type CliProblem,
} from "#src/domain/features/accounts/cli-account.ts";

const REQUEST_MS = 90_000;
const NO_CONNECTION = "The site can't be reached. Try again.";
const UNKNOWN_ANSWER =
  "The site's answer couldn't be read. Your copy of this command may be too old.";

const PROBLEMS: Readonly<Record<CliProblem, string>> = {
  "admins-only": "Only admins can do this.",
  busy: "Another download is running. Try again when it ends.",
  "invalid-options": "The site can't use one of these options.",
  limited: "That was too many requests. Try again in 15 minutes.",
  "not-found": "There is nothing with this ID.",
  "permission-missing":
    "This sign-in came before this command did. To allow it, run: drudgery login",
  "signed-out": SIGNED_OUT,
  "site-fault": "Something went wrong on the site. Try again.",
};

async function problemText(
  response: Response,
  words: Partial<Record<CliProblem, string>>,
): Promise<string> {
  try {
    const { problem } = CLI_PROBLEM_ANSWER.parse(await response.json());
    return words[problem] ?? PROBLEMS[problem];
  } catch {
    return PROBLEMS["site-fault"];
  }
}

interface ReadOptions {
  /** Stops the request when nobody needs the answer. */
  readonly signal?: AbortSignal;
}

interface SiteRequest extends ReadOptions {
  readonly path: string;
  readonly query?: URLSearchParams;
  /** A feature's own words for a problem. */
  readonly words?: Partial<Record<CliProblem, string>>;
}

/** Asks the site as the person who signed in. */
async function askSite({
  path,
  query,
  words = {},
  signal,
}: SiteRequest): Promise<Response> {
  const origin = siteOrigin();
  const url = new URL(path, origin);
  url.search = query?.toString() ?? "";
  const headers = { authorization: `Bearer ${await accessToken(origin)}` };
  const timeout = AbortSignal.timeout(REQUEST_MS);
  let response: Response | undefined;
  try {
    response = await fetch(url, {
      headers,
      redirect: "error",
      signal:
        signal === undefined ? timeout : AbortSignal.any([timeout, signal]),
    });
  } catch (error) {
    throw new CommandError(NO_CONNECTION, { cause: error });
  }
  if (!response.ok) {
    throw new CommandError(await problemText(response, words));
  }
  return response;
}

/** Asks the site, and checks that the answer has the expected fields. */
async function readSite<Schema extends z.ZodType>(
  schema: Schema,
  request: SiteRequest,
): Promise<z.infer<Schema>> {
  const response = await askSite(request);
  try {
    return schema.parse(await response.json());
  } catch (error) {
    throw new CommandError(UNKNOWN_ANSWER, { cause: error });
  }
}

export type { ReadOptions };
export { askSite, NO_CONNECTION, readSite };
