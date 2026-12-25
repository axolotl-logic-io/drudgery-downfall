import { describe, expect, test, vi } from "vitest";
import { reloadForNewerBuild } from "@/components/features/site/newer-build-reload.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";

const START = Date.parse("2026-10-13T12:00:00.000Z");

function memoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const items = new Map<string, string>();
  return {
    getItem: (key: string): string | null => items.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      items.set(key, value);
    },
  };
}

describe("reloading for a newer build", () => {
  test("stamps the reload before it reloads", () => {
    const storage = memoryStorage();
    const reloadAgain = vi.fn<() => void>();
    const reload = vi.fn<() => void>(() => {
      reloadForNewerBuild(storage, reloadAgain, () => START);
    });

    reloadForNewerBuild(storage, reload, () => START);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(reloadAgain).not.toHaveBeenCalled();
  });

  test("doesn't reload again within a minute", () => {
    const storage = memoryStorage();
    const reload = vi.fn<() => void>();

    reloadForNewerBuild(storage, reload, () => START);
    reloadForNewerBuild(storage, reload, () => START + MS_PER_MINUTE - 1);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("reloads again once a minute has passed", () => {
    const storage = memoryStorage();
    const reload = vi.fn<() => void>();

    reloadForNewerBuild(storage, reload, () => START);
    reloadForNewerBuild(storage, reload, () => START + MS_PER_MINUTE);

    expect(reload).toHaveBeenCalledTimes(2);
  });

  test("doesn't reload without storage to stamp", () => {
    const reload = vi.fn<() => void>();

    reloadForNewerBuild(null, reload, () => START);

    expect(reload).not.toHaveBeenCalled();
  });
});
