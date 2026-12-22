import { expect, test } from "vitest";
import { zoteroNoteKey } from "@/server/infrastructure/zotero/zotero-note-key.ts";

// The keys Zotero documents: 8 characters, without 0, 1 and O.
const ZOTERO_OBJECT_KEY = /^[23456789ABCDEFGHIJKLMNPQRSTUVWXYZ]{8}$/u;

test("a note's Zotero key has Zotero's form and stays the same for the note", async () => {
  const ids = Array.from({ length: 200 }, () => crypto.randomUUID());
  const keys = await Promise.all(ids.map(zoteroNoteKey));

  for (const key of keys) {
    expect(key).toMatch(ZOTERO_OBJECT_KEY);
  }

  await expect(Promise.all(ids.map(zoteroNoteKey))).resolves.toStrictEqual(
    keys,
  );
  expect(new Set(keys).size).toBe(ids.length);
});
