import { MOST_ZOTERO_OBJECTS } from "@/constants/features/zotero/zotero.ts";
import { formatCount, formatQuantity } from "@/copy/shared/count.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";

const SYNC = "Sync";
const TOO_LARGE = `This collection is too large to sync, because it has more than ${formatCount(MOST_ZOTERO_OBJECTS)} items.`;

// Zotero setup in the New passage dialog, the Zotero List passage page,
// and its section on the grimoire's overview.
const ZOTERO_COPY = {
  setup: {
    title: "Create a Zotero List",
    // The steps of Zotero setup in the New passage dialog.
    steps: {
      connect: "Connect",
      connected: "Connected",
      connectedAs: (username: string): string => `as ${username}`,
      disconnect: "Disconnect",
      collection: "Collection",
      // How many works are directly in a collection, as a screen reader
      // reads the count beside it.
      count: (count: number): string => formatQuantity(count, "work", "works"),
      checkmarks: "Checkmarks",
      optional: "optional",
    },
    connect: "Connect Zotero",
    notConfigured: "This site isn’t set up to connect to Zotero yet.",
    connectHint:
      "Zotero asks you to approve access to your personal library, then sends you back to this dialog.",
    disconnectConfirm: {
      title: "Disconnect Zotero?",
      description: `${SITE_COPY.name} stops reaching your Zotero library. Your Zotero List passages stay, and show their last sync until you connect again.`,
      confirm: "Disconnect",
      cancel: "Cancel",
    },
    disconnectFailed: "Zotero couldn’t be disconnected. Try again.",
    // The site can no longer read the key that disconnecting revokes.
    reconnectFirst:
      "Zotero couldn’t be disconnected, because its saved access can’t be read any more. Connect Zotero again, then disconnect it.",
    // When the user couldn’t be sent to Zotero.
    connectUnsent: "Zotero couldn’t be connected. Try again.",
    // After Zotero sends the user back.
    connectedNow: "Zotero is connected.",
    connectUnavailable:
      "Zotero didn’t answer just now, so it couldn’t be connected. Try again in a few minutes.",
    connectFailed:
      "Zotero couldn’t be connected. If you declined, nothing changed. Try again.",
    noLibrary:
      "Zotero couldn’t be connected, because the access that you approved doesn’t include your personal library. Connect Zotero again, and leave library access on when Zotero asks.",
    // When Zotero didn't confirm that it revoked a key that the site gave up.
    // The link to the user's keys follows.
    keyKept:
      "Zotero is disconnected, but its key may still work, because Zotero didn’t confirm that it was revoked.",
    earlierKeyKept:
      "Your earlier Zotero key may still work, because Zotero didn’t confirm that it was revoked.",
    checkKeys: "Check your keys on Zotero’s site",
    // On the Grimoires page, when Zotero sends the user back too late or
    // twice, so there is no page of theirs to return to.
    requestEnded:
      "Your request to connect Zotero expired or was already used. Open your grimoire, then connect Zotero again.",
    // On the Grimoires page, when this site failed after Zotero sent the user
    // back.
    connectFault: `Zotero couldn’t be connected, because something went wrong in ${SITE_COPY.name}. Open your grimoire, then connect Zotero again.`,
    // On the sign-in page, when Zotero sends back a user who is signed out.
    signedOut:
      "You were signed out before Zotero was connected, so sign in, then connect Zotero again from your grimoire.",
    collection: "Collection",
    collectionHint:
      "The passage shows the works directly in this collection. Works only in its subcollections stay out.",
    noCollections:
      "To create a Zotero List, first add a collection to your library in Zotero.",
    // Why setup can't list the collections.
    collectionsProblems: {
      "too-many": `Your Zotero library has more than ${formatCount(MOST_ZOTERO_OBJECTS)} collections, which is too many to show here.`,
      unavailable:
        "Zotero didn’t return your collections just now. Try again in a few minutes.",
    },
    chooseCollection: "Choose a collection.",
    // Why an import stopped before it made a passage, and what to do next.
    importProblems: {
      "access-ended": `Zotero no longer gives ${SITE_COPY.name} access to your library. Connect Zotero again, then choose a collection.`,
      "collection-missing":
        "This collection is no longer in your Zotero library. Choose another collection.",
      "zotero-unavailable":
        "Zotero didn’t answer just now, so the passage wasn’t created. Try again in a few minutes.",
      "zotero-busy":
        "Zotero is limiting requests just now, so the passage wasn’t created. Try again in a few minutes.",
      "collection-too-large": `${TOO_LARGE} Choose a smaller collection.`,
    },
    checkable: "Checkable",
    checkableHint: `Each reference gets a checkmark. Checkmarks stay in ${SITE_COPY.name}: they don’t change your Zotero library.`,
    shared:
      "Everyone in this grimoire can see this passage’s references and checkmarks, and mark them. Only you can sync the passage or change its settings.",
    create: "Create and sync",
    creating: "Creating and syncing…",
  },
  // Why a sync of a passage stopped, and what its owner can do next.
  problems: {
    "access-ended": `Zotero no longer gives ${SITE_COPY.name} access to this library. Connect Zotero again, then sync.`,
    "collection-missing":
      "This collection is no longer in your Zotero library. You can keep the passage as it is, or remove it.",
    "other-account":
      "Zotero is connected to a different account than this passage’s. Connect the account the collection is in, then sync.",
    "zotero-unavailable":
      "Zotero didn’t answer just now. Your references are kept. Try syncing again in a few minutes.",
    "zotero-busy":
      "Zotero is limiting requests just now. Your references are kept. Wait a few minutes, then sync again.",
    "collection-too-large": `${TOO_LARGE} Your references are kept. Take some items out of the collection in Zotero, then sync again.`,
    "site-fault": `${SITE_COPY.name} couldn’t finish the sync. Your references are kept. Try syncing again in a few minutes.`,
  },
  // Why a passage's collection can't be reached until a sync succeeds.
  unavailable: {
    "access-ended": `${SITE_COPY.name} can’t reach this collection because Zotero access ended.`,
    "collection-missing": `${SITE_COPY.name} can’t reach this collection because it is no longer in the Zotero library.`,
    "other-account": `${SITE_COPY.name} can’t reach this collection because Zotero is connected to a different account.`,
  },
  list: {
    sync: SYNC,
    syncing: "Syncing…",
    lastSynced: "Last synced",
    // When the request to sync gets no answer.
    syncFailed:
      "The sync couldn’t be started. Your references are kept. Try again.",
    alreadySyncing:
      "This passage is syncing already. Wait for that sync to finish.",
    // Under the time of the last successful sync. For the owner, why the last
    // one failed follows. Everyone else reads whom to ask.
    failed: "The last sync failed.",
    askOwner: "Ask the passage’s owner to sync it.",
    // A checkmark changed after the owner turned checkmarks off. The page
    // updates with the answer.
    marksClosed: "This passage no longer has checkmarks.",
    search: "Search references",
    noMatch: (text: string): string => `No references match “${text}”.`,
    // While the collection has no works, for its owner, who can sync it,
    // and for everyone else, and on its pinned card.
    empty: `To add references, add works to this collection in Zotero, then select ${SYNC} above.`,
    emptyShared:
      "To add references, add works to this collection in Zotero, then ask the passage’s owner to sync it.",
    pinnedEmpty: `To add references, add works to this collection in Zotero, then open this passage and select ${SYNC}.`,
    openInZotero: "Open in Zotero",
    openInZoteroFor: (entry: string): string => `Open in Zotero: ${entry}`,
    check: (entry: string): string => `Checkmark for ${entry}`,
    changeFailed: "The change to the reference couldn’t be saved. Try again.",
    // A checkmark, move or burial whose reference, or the one it went before,
    // left the passage, as a sync can make it. The page updates with the answer.
    referenceGone:
      "This passage’s references changed, so your change couldn’t be saved. The passage now shows its current references.",
    // A reference's actions menu, and the section of the references
    // set aside with it.
    actions: (entry: string): string => `Actions for ${entry}`,
    bury: "Bury",
    unbury: "Unbury",
    buried: "Buried",
    count: (count: number): string =>
      formatQuantity(count, "reference", "references"),
  },
  // The Hide checked button beside the search on a Zotero List passage's
  // page, how many references it hides, and the button that shows them.
  filters: {
    hideChecked: "Hide checked",
    clear: "Show checked",
    hidden: (hidden: number, of: number): string =>
      `Checked references hidden: ${formatCount(hidden)} of ${formatCount(of)}.`,
    noMatch: "Every matching reference is checked.",
  },
  settings: {
    name: "Name",
    nameHint:
      "The passage takes its collection’s name until you give it another one.",
    collection: (name: string): string => `Collection: ${name}`,
    remove: "Remove passage",
    removeConfirm: {
      title: "Remove this passage?",
      description:
        "The passage, its references and their checkmarks leave this grimoire. Your Zotero library stays as it is. This can’t be undone.",
      confirm: "Remove",
      cancel: "Cancel",
    },
    // On the grimoire's page, which opens once the passage is gone.
    removed: "Passage removed.",
    unavailable: "This passage is no longer available.",
  },
} as const;

export { ZOTERO_COPY };
