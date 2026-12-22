// The control requests under /_fake/ through which tests set up and steer
// the fake Zotero (fake-zotero.ts). fake-zotero-kit.ts sends them.
import { z } from "zod";
import {
  addItem,
  addUser,
  editItem,
  type FakeItem,
  type FakeState,
  type FakeUser,
  newKey,
  SERVICE_UNAVAILABLE,
  userOf,
  wake,
} from "./fake-zotero-state.ts";

const CONTROL_PATH = /^\/_fake\//u;

const TAG = z.object({ tag: z.string(), type: z.number().optional() });
const USER_ONLY = z.object({ userId: z.string() });
const API_KEY = z.object({ apiKey: z.string() });
const ITEM_KEY = USER_ONLY.extend({ itemKey: z.string() });
const ITEM_EDIT = z.object({
  bib: z.string().optional(),
  citation: z.string().optional(),
  tags: z.array(TAG).optional(),
  collections: z.array(z.string()).optional(),
  note: z.string().optional(),
  parentItem: z.string().optional(),
  trashed: z.boolean().optional(),
});

function itemOf(user: FakeUser, itemKey: string): FakeItem {
  const item = user.items.get(itemKey);
  if (item === undefined) {
    throw new Error(`No fake Zotero item ${itemKey}`);
  }
  return item;
}

const CONTROLS: Readonly<
  Record<string, (state: FakeState, body: unknown) => unknown>
> = {
  users(state: FakeState, body: unknown): unknown {
    const { username } = z.object({ username: z.string() }).parse(body);
    return { userId: addUser(state, username).id };
  },
  collections(state: FakeState, body: unknown): unknown {
    const { userId, name, parent } = USER_ONLY.extend({
      name: z.string(),
      parent: z.string().optional(),
    }).parse(body);
    const key = newKey();
    userOf(state, userId).collections.set(key, { key, name, parent });
    return { key };
  },
  collection(state: FakeState, body: unknown): unknown {
    const { userId, collectionKey, name, remove } = USER_ONLY.extend({
      collectionKey: z.string(),
      name: z.string().optional(),
      remove: z.boolean().default(false),
    }).parse(body);
    const { collections } = userOf(state, userId);
    const collection = collections.get(collectionKey);
    if (remove) {
      collections.delete(collectionKey);
    } else if (collection !== undefined && name !== undefined) {
      collection.name = name;
    }
    return {};
  },
  // A bibliographic item or, with parentItem, a child note.
  items(state: FakeState, body: unknown): unknown {
    const { userId, ...seed } = USER_ONLY.extend({
      key: z.string().exactOptional(),
      itemType: z.string().exactOptional(),
      bib: z.string().exactOptional(),
      citation: z.string().exactOptional(),
      title: z.string().exactOptional(),
      tags: z.array(TAG).exactOptional(),
      collections: z.array(z.string()).exactOptional(),
      parentItem: z.string().exactOptional(),
      note: z.string().exactOptional(),
    }).parse(body);
    return { key: addItem(userOf(state, userId), seed).key };
  },
  // Changes an item or a note, as someone editing it in Zotero would.
  item(state: FakeState, body: unknown): unknown {
    const { userId, itemKey } = ITEM_KEY.parse(body);
    editItem(itemOf(userOf(state, userId), itemKey), ITEM_EDIT.parse(body));
    return {};
  },
  // Deletes an item or a note for good, as emptying the trash does.
  "delete-item"(state: FakeState, body: unknown): unknown {
    const { userId, itemKey } = ITEM_KEY.parse(body);
    const user = userOf(state, userId);
    user.items.delete(itemKey);
    user.deleted.add(itemKey);
    return {};
  },
  "read-item"(state: FakeState, body: unknown): unknown {
    const { userId, itemKey } = ITEM_KEY.parse(body);
    return userOf(state, userId).items.get(itemKey) ?? null;
  },
  patches(state: FakeState, body: unknown): unknown {
    return userOf(state, USER_ONLY.parse(body).userId).patches;
  },
  "note-writes"(state: FakeState, body: unknown): unknown {
    return userOf(state, USER_ONLY.parse(body).userId).noteWrites;
  },
  interfere(state: FakeState, body: unknown): unknown {
    const { userId, itemKey, edit, times } = ITEM_KEY.extend({
      edit: ITEM_EDIT,
      times: z.number().int().default(1),
    }).parse(body);
    userOf(state, userId).interference.set(itemKey, { edit, times });
    return {};
  },
  fail(state: FakeState, body: unknown): unknown {
    const { userId, afterWrites, status } = USER_ONLY.extend({
      afterWrites: z.number().int(),
      status: z.number().int().default(SERVICE_UNAVAILABLE),
    }).parse(body);
    const user = userOf(state, userId);
    user.writesBeforeFailure = afterWrites;
    user.failStatus = status;
    return {};
  },
  recover(state: FakeState, body: unknown): unknown {
    userOf(state, USER_ONLY.parse(body).userId).writesBeforeFailure = undefined;
    return {};
  },
  hold(state: FakeState, body: unknown): unknown {
    userOf(state, USER_ONLY.parse(body).userId).hold = true;
    return {};
  },
  // Answers once a collection item request for the user is held.
  async held(state: FakeState, body: unknown): Promise<unknown> {
    const { userId } = USER_ONLY.parse(body);
    if ((state.held.get(userId) ?? []).length === 0) {
      await new Promise<void>((resolve) => {
        state.holdWaiters.set(userId, [
          ...(state.holdWaiters.get(userId) ?? []),
          resolve,
        ]);
      });
    }
    return {};
  },
  release(state: FakeState, body: unknown): unknown {
    const { userId } = USER_ONLY.parse(body);
    userOf(state, userId).hold = false;
    wake(state.held, userId);
    return {};
  },
  revoke(state: FakeState, body: unknown): unknown {
    const key = state.keys.get(API_KEY.parse(body).apiKey);
    if (key !== undefined) {
      key.revoked = true;
    }
    return {};
  },
  key(state: FakeState, body: unknown): unknown {
    return state.keys.get(API_KEY.parse(body).apiKey) ?? null;
  },
};

// The answer to the control request at path, under /_fake/.
function control(state: FakeState, path: string, body: unknown): unknown {
  const run = CONTROLS[path.replace(CONTROL_PATH, "")];
  if (run === undefined) {
    throw new Error(`No fake Zotero control ${path}`);
  }
  return run(state, body);
}

export { control };
