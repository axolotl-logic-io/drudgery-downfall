import { NextResponse } from "next/server";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { GRIMOIRES_PATH, SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import {
  finishZoteroConnection,
  withOutcome,
} from "@/server/features/zotero/zotero-connection.ts";
import { AppError } from "@/util/shared/app-error.ts";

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
    const { kind, address } = await finishZoteroConnection(user.id, {
      token: query.get("oauth_token") ?? "",
      verifier: query.get("oauth_verifier") ?? "",
    });
    if (kind === "connected") {
      record.saved();
    } else {
      record.refused(kind);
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
