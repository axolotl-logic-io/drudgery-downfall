import { z } from "zod";
import { themeCookieHeader } from "@/components/features/appearance/theme-choice.ts";
import { THEMES } from "@/components/features/appearance/themes.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";

const CHOICE = z.object({ theme: z.enum(THEMES) });

// Saves only this browser's theme. Signed-out pages use this route too.
export async function PUT(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin) {
    return new Response(null, { status: HTTP_STATUS.forbidden });
  }
  const contentType = request.headers.get("content-type")?.split(";").at(0);
  if (contentType !== "application/json") {
    return new Response(null, { status: HTTP_STATUS.badRequest });
  }
  const raw: unknown = await request.json().catch(() => undefined);
  const choice = CHOICE.safeParse(raw);
  if (!choice.success) {
    return new Response(null, { status: HTTP_STATUS.badRequest });
  }
  return new Response(null, {
    status: HTTP_STATUS.noContent,
    headers: {
      "set-cookie": themeCookieHeader(
        choice.data.theme,
        url.protocol === "https:",
      ),
    },
  });
}
