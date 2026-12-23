// The key under which a waiting note is added to Zotero. Making it
// from the note's own id lets a later sync find a note that Zotero added
// while its answer never arrived
// (https://www.zotero.org/support/dev/web_api/v3/syncing).

// Zotero's keys have 8 of these characters
// (https://www.zotero.org/support/dev/web_api/v3/write_requests#object_keys).
const KEY_CHARACTERS = ["23456789", "ABCDEFGHIJKLMN", "PQRSTUVWXYZ"].join("");
const KEY_LENGTH = 8;

// The Zotero key made from name, which starts with the id of the note's row:
// always the same one.
async function zoteroNoteKey(name: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(name),
  );
  return Array.from(new Uint8Array(digest, 0, KEY_LENGTH), (byte) =>
    KEY_CHARACTERS.charAt(byte % KEY_CHARACTERS.length),
  ).join("");
}

export { zoteroNoteKey };
