import { type MockInstance, vi } from "vitest";

export function spyOnErrorLog(): MockInstance<Console["error"]> {
  return vi.spyOn(console, "error").mockImplementation(() => {
    // Keep the log out of the test report.
  });
}
