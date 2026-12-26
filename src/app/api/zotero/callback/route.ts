import { NextResponse } from "next/server";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { GRIMOIRES_PATH, SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import {
  finishZoteroConnection,
  withOutcome,
} from "@/server/features/zotero/zotero-connection.ts";
import { AppError } from "@/util/shared/app-error.ts";

// finishZoteroConnection answers only with the address to go back to.
function refusalOf(
  address: string,
  verifier: string,
): ActionReason | undefined {
  const { pathname, searchParams } = new URL(address, "http://return.invalid");
  const outcome = searchParams.get("zotero");
  if (outcome === "connected" || outcome === "earlier-key-kept") {
    return undefined;
  }
  if (pathname === GRIMOIRES_PATH) {
    return "expired-link";
  }
  if (outcome === "no-library" || verifier === "") {
    return "access-ended";
  }
  return "zotero-unavailable";
}

async function finishedAddress(
  user: User | undefined,
  query: URLSearchParams,
): Promise<string> {
  return await recordAction("zotero.finish-connecting", async (record) => {
    if (user === undefined) {
      record.refused("signed-out");
      return withOutcome(SIGN_IN_PATH, "signed-out");
    }
    record.by(user.id);
    const verifier = query.get("oauth_verifier") ?? "";
    const address = await finishZoteroConnection(user.id, {
      token: query.get("oauth_token") ?? "",
      verifier,
    });
    const refusal = refusalOf(address, verifier);
    if (refusal === undefined) {
      record.saved();
    } else {
      record.refused(refusal);
    }
    return address;
  });
}

export async function GET(request: Request): Promise<Response> {
  const user = await currentUser();
  let back: string;
  try {
    back = await finishedAddress(user, new URL(request.url).searchParams);
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error;
    }
    back = withOutcome(GRIMOIRES_PATH, "site-fault");
  }
  return NextResponse.redirect(
    new URL(back, request.url),
    HTTP_STATUS.seeOther,
  );
}
