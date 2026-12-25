// The control requests to /_fake/ through which tests set up and steer the
// fake Zotero (fake-zotero.ts). steerZotero (fake-zotero-test-kit.ts) sends
// them.
import { z } from "zod";
import { type FakeState, newKey, userNamed } from "./fake-zotero-state.ts";

const ITEM = z.object({
  // The item's MLA entry as Zotero's bib HTML gives it, inside the
  // csl-entry div.
  bib: z.string(),
  citation: z.string().default("(Untitled)"),
  itemType: z.string().default("book"),
  tags: z.array(z.string()).default([]),
  collections: z.array(z.string()),
});

const CONTROL = z.discriminatedUnion("kind", [
  // Adding answers the new object's key.
  z.object({
    kind: z.literal("add-collection"),
    name: z.string(),
    parent: z.string().optional(),
  }),
  z.object({ kind: z.literal("add-item"), item: ITEM }),
  z.object({
    kind: z.literal("rename-collection"),
    collectionKey: z.string(),
    name: z.string(),
  }),
  // Leaves the collection's items in the library.
  z.object({
    kind: z.literal("delete-collection"),
    collectionKey: z.string(),
  }),
  z.object({
    kind: z.literal("edit-item"),
    itemKey: z.string(),
    edit: z.object({
      bib: z.string().exactOptional(),
      citation: z.string().exactOptional(),
      tags: z.array(z.string()).exactOptional(),
      collections: z.array(z.string()).exactOptional(),
    }),
  }),
  // Revokes the user's API keys, as deleting them on zotero.org does.
  z.object({ kind: z.literal("revoke-keys") }),
  // Answers how many of the user's keys work.
  z.object({ kind: z.literal("count-keys") }),
  // Makes deleting a key of the user fail, or ends that.
  z.object({ kind: z.literal("keep-keys"), isKeeping: z.boolean() }),
  // Sets what Zotero says that the user's keys may do. Without access, its
  // answer leaves that out.
  z.object({ kind: z.literal("set-access"), access: z.unknown().optional() }),
  // Makes every library request for the user fail, or ends that.
  z.object({ kind: z.literal("fail"), isFailing: z.boolean() }),
  // Holds the user's next request for collection items, or a later one after
  // the number that pass. "held" answers once it came, and "release" lets it go
  // on.
  z.object({ kind: z.literal("hold"), passing: z.number().default(0) }),
  z.object({ kind: z.enum(["held", "release"]) }),
]);
type FakeItemSeed = z.input<typeof ITEM>;
type ZoteroControl = z.input<typeof CONTROL>;

function found<Value>(objects: Map<string, Value>, key: string): Value {
  const object = objects.get(key);
  if (object === undefined) {
    throw new Error(`No fake Zotero object ${key}`);
  }
  return object;
}

function added<Value>(objects: Map<string, Value>, object: Value): string {
  const key = newKey();
  objects.set(key, object);
  return key;
}

// Does what the control request asks. The key of what it added, the count it
// asked for, or "".
async function control(
  state: FakeState,
  username: string,
  body: unknown,
): Promise<string> {
  const user = userNamed(state, username);
  const { collections, items } = user;
  const asked = CONTROL.parse(body);
  switch (asked.kind) {
    case "add-collection":
      user.version += 1;
      return added(collections, { name: asked.name, parent: asked.parent });
    case "add-item":
      user.version += 1;
      return added(items, asked.item);
    case "rename-collection":
      user.version += 1;
      found(collections, asked.collectionKey).name = asked.name;
      return "";
    case "delete-collection":
      user.version += 1;
      collections.delete(asked.collectionKey);
      return "";
    case "edit-item":
      user.version += 1;
      Object.assign(found(items, asked.itemKey), asked.edit);
      return "";
    case "revoke-keys":
      for (const [apiKey, holder] of state.keys) {
        if (holder === user) {
          state.keys.delete(apiKey);
        }
      }
      return "";
    case "count-keys":
      return String(
        [...state.keys.values()].filter((holder) => holder === user).length,
      );
    case "keep-keys":
      user.isKeepingKeys = asked.isKeeping;
      return "";
    case "set-access":
      user.access = asked.access;
      return "";
    case "fail":
      user.isFailing = asked.isFailing;
      return "";
    case "hold":
      user.gate = {
        passing: asked.passing,
        reached: Promise.withResolvers(),
        opened: Promise.withResolvers(),
        isTaken: false,
      };
      return "";
    case "held":
      await user.gate?.reached.promise;
      return "";
    default:
      user.gate?.opened.resolve();
      return "";
  }
}

export type { FakeItemSeed, ZoteroControl };
export { control };
