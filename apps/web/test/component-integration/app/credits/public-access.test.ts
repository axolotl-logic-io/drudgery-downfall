import { NextRequest } from "next/server";
import { describe, expect, test } from "vitest";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { proxy } from "@/proxy.ts";

describe("public access", () => {
  test("opens Credits without a session", () => {
    const response = proxy(new NextRequest("http://localhost/credits"));

    expect(response.status).toBe(HTTP_STATUS.ok);
    expect(response.headers.get("location")).toBeNull();
  });
});
