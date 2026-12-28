import { homedir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";
import { CommandError } from "#src/cli/drudgery/base/command.ts";

const SITE = "https://drudgery.fun";
const LOCAL_HOSTS: ReadonlySet<string> = new Set(["127.0.0.1", "localhost"]);

/** The site to use. DRUDGERY_SITE names another one, such as a local site. */
function siteOrigin(): string {
  const { DRUDGERY_SITE = SITE } = env;
  const url = URL.parse(DRUDGERY_SITE);
  const isSafe =
    url?.protocol === "https:" ||
    (url?.protocol === "http:" && LOCAL_HOSTS.has(url.hostname));
  if (url === null || !isSafe || url.href !== `${url.origin}/`) {
    throw new CommandError(
      "DRUDGERY_SITE must be an address such as https://example.com, without a path.",
    );
  }
  return url.origin;
}

function settingsFolder(): string {
  const { XDG_CONFIG_HOME = "" } = env;
  const parent =
    XDG_CONFIG_HOME === "" ? join(homedir(), ".config") : XDG_CONFIG_HOME;
  return join(parent, "drudgery");
}

export { settingsFolder, siteOrigin };
