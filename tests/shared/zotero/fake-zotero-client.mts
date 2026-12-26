// Made-up values, not Drudgery's Downfall's registration at Zotero.
const FAKE_CLIENT: { readonly key: string; readonly secret: string } = {
  key: "fake-zotero-client",
  secret: "fake-zotero-secret",
};

function fakeZoteroClientEnvironment(): Record<string, string> {
  return Object.fromEntries([
    ["ZOTERO_CLIENT_KEY", FAKE_CLIENT.key],
    ["ZOTERO_CLIENT_SECRET", FAKE_CLIENT.secret],
  ]);
}

export { FAKE_CLIENT, fakeZoteroClientEnvironment };
