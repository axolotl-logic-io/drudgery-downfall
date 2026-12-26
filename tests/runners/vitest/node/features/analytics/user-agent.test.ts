import { describe, expect, test } from "vitest";
import {
  browserName,
  deviceKind,
} from "@/shared/features/analytics/user-agent.ts";

const SAMPLES = [
  [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1",
    "phone",
    "Safari 19",
  ],
  [
    "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36",
    "phone",
    "Chrome 143",
  ],
  [
    "Mozilla/5.0 (Linux; Android 16; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
    "tablet",
    "Chrome 143",
  ],
  [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0",
    "desktop",
    "Edge 143",
  ],
  [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:145.0) Gecko/20100101 Firefox/145.0",
    "desktop",
    "Firefox 145",
  ],
  ["", "desktop", "other"],
] as const;

describe("a user agent", () => {
  test.each(SAMPLES)("%s is on a %s with %s", (userAgent, device, browser) => {
    expect(deviceKind(userAgent)).toBe(device);
    expect(browserName(userAgent)).toBe(browser);
  });
});
