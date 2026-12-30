import { EXPORT_USERS_ALL, EXPORT_USERS_PARAMETER } from "@/shared/constants/export-file.ts";

/** Whether a request asks for everyone's rows instead of the account's own. */
function isForEveryone({ url }: Request): boolean {
  return new URL(url).searchParams.get(EXPORT_USERS_PARAMETER) === EXPORT_USERS_ALL;
}

export { isForEveryone };
