import { NextRequest } from "next/server";
import { describe, expect, test } from "vitest";
import { proxy } from "@/proxy.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";

describe("public access", () => {
  test("opens Credits without a session", () => {
    const response = proxy(new NextRequest("http://localhost/credits"));

    expect(response.status).toBe(HTTP_STATUS.ok);
    expect(response.headers.get("location")).toBeNull();
  });
});
