import { describe, expect, test } from "vitest";
import { checkWebLayers } from "./lint-fixtures.ts";

describe("web module boundaries", () => {
  test("allows the route, action, and shared entry points at their intended boundaries", async ({
    signal,
  }) => {
    await expect(
      checkWebLayers(
        {
          "app/page.js":
            'import "@/components/features/form.js"; import "@/components/features/header.js";',
          "app/error.js":
            '"use client"; import "@/components/features/form.js";',
          "app/api/zotero/callback/route.ts":
            'import "@/server/writes/save.js";',
          "app/api/appearance/route.js":
            'import "@/server/writes/save.js"; export async function PUT() {}',
          "components/features/form.js":
            '"use client"; import "@/components/ui/form.js"; import "@/hooks/use-form.js"; import "@/shared/browser/focus.js"; import { save } from "@/actions/save.js";',
          "components/features/header.js":
            'import "@/server/reads/user.js"; import "@/components/ui/form.js";',
          "components/ui/form.js": 'import "@/copy/form.js";',
          "copy/form.js": 'import "@/shared/domain/fields.js";',
          "hooks/use-form.js": 'import "@/shared/browser/focus.js";',
          "actions/save.js":
            '"use server"; import "@/actions/shared/session.js"; import "@/server/writes/save.js"; export async function save() {}',
          "actions/shared/session.js": 'import "@/shared/domain/fields.js";',
          "server/reads/user.js": "export const user = 0;",
          "server/writes/save.js": 'import "../shared/cookie.js";',
          "server/shared/cookie.js": 'import "next/headers";',
          "shared/browser/focus.js": "export const focus = 0;",
          "shared/domain/fields.js": 'export const fields = ["name"];',
          "shared/format/label.js": 'import "@/copy/form.js";',
          "shared/paths/form-path.ts": 'import type { Route } from "next";',
        },
        signal,
      ),
    ).resolves.toStrictEqual({});
  });

  test("rejects hidden imports and dependencies across shared and request boundaries", async ({
    signal,
  }) => {
    const diagnostics = await checkWebLayers(
      {
        "app/page.js":
          'import "@/components/features/header.js"; import "@/server/reads/read.js"; import "@/server/infrastructure/db/client.js";',
        "app/extra.js": "export const extra = 0;",
        "components/features/form.js":
          '"use client"; export * from "@/components/ui/client-barrel.js"; import "@/actions/shared/session.js";',
        "components/features/header.js":
          'import "@/shared/browser/focus.js"; import "@/server/writes/save.js"; import "@/server/infrastructure/db/client.js";',
        "components/ui/client-barrel.js":
          'export * from "../../server/infrastructure/db/client.js";',
        "components/ui/helper.js": "export const helper = 0;",
        "copy/form.js": 'import "@/shared/browser/focus.js";',
        "server/reads/read.js": 'export * from "@/server/writes/save.js";',
        "hooks/type-import.ts":
          'import { save, type SaveState } from "@/actions/save-state.ts";',
        "actions/save-state.ts":
          '"use server"; export type SaveState = string; export async function save() {}',
        "actions/save.js":
          '"use server"; export { write } from "@/server/writes/save.js";',
        "actions/shared/session.js": 'import "../save.js";',
        "actions/queries.js":
          '"use server"; import "@/server/infrastructure/db/client.js";',
        "server/writes/save.js":
          'import "@/actions/save.js"; export async function write() {}',
        "server/writes/focus.js": 'import "@/components/ui/helper.js";',
        "server/views/preview.js": 'import "@/hooks/use-helper.js";',
        "hooks/use-helper.js": "export const helper = 0;",
        "shared/browser/focus.js": "export const focus = 0;",
        "shared/themes/focus.js": 'import "../browser/focus.js";',
        "shared/format/react.js": 'import "react";',
        "shared/domain/model.js": 'export * from "../format/label.js";',
        "shared/format/label.js":
          'export const text = () => import("@/server/writes/save.js");',
        "shared/domain/fields.js":
          "export const fields = (path) => import(path);",
        "server/infrastructure/db/client.js": "export const adapter = 0;",
        "server/reads/route.js": 'import "../../app/page.js";',
        "legacy/stray.js": "export const stray = 0;",
      },
      signal,
    );

    expect(diagnostics).toStrictEqual({
      "actions/queries.js": [expect.stringContaining("storage adapters")],
      "actions/save.js": [expect.stringContaining("Define the Server Action")],
      "actions/shared/session.js": [
        expect.stringContaining("cannot import the feature"),
      ],
      "app/extra.js": [expect.stringContaining("Move this implementation")],
      "app/page.js": [expect.stringContaining("storage adapters")],
      "components/features/form.js": [expect.stringContaining("private")],
      "components/features/header.js": [
        expect.stringContaining("a hook or browser helper"),
        expect.stringContaining("cannot import server writes"),
        expect.stringContaining("storage adapters"),
      ],
      "components/ui/client-barrel.js": [
        expect.stringContaining("through a Server Action"),
      ],
      "copy/form.js": [expect.stringContaining("Copy can import only")],
      "hooks/type-import.ts": [expect.stringContaining("shared/domain")],
      "legacy/stray.js": [expect.stringContaining("Move this module into")],
      "server/reads/read.js": [
        expect.stringContaining("cannot import server writes"),
      ],
      "server/reads/route.js": [
        expect.stringContaining("cannot import from app/"),
      ],
      "server/views/preview.js": [
        expect.stringContaining("a hook or browser helper"),
      ],
      "server/writes/focus.js": [
        expect.stringContaining("components or browser code"),
      ],
      "server/writes/save.js": [
        expect.stringContaining("cannot import Server Actions"),
      ],
      "shared/domain/fields.js": [expect.stringContaining("literal module")],
      "shared/domain/model.js": [
        expect.stringContaining("only from shared/domain/"),
      ],
      "shared/format/label.js": [
        expect.stringContaining("only from shared/ and copy/"),
      ],
      "shared/format/react.js": [expect.stringContaining("Keep React")],
      "shared/themes/focus.js": [
        expect.stringContaining("Keep browser helpers out"),
      ],
    });
  });
});
