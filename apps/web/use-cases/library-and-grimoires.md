# Library and grimoires

The conventions for these cases are in [the index](README.md#conventions).

## use_case_view_library

The user visits the Library to find a grimoire or spell.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - They choose **Library** in the site header or open `/library`.
- **Outcome:**
  - The header link, page title and trail band read **Library**. Unanswered invitations appear first, each with **Accept** and **Decline**. [`use_case_accept_pending_grimoire`](grimoire-members.md#use_case_accept_pending_grimoire)
  - The search box labeled “Find a grimoire or spell…” follows any unanswered invitations.
  - **Pinned** follows the search box and shows the user's pinned grimoires as cards. With no pins, it tells the user to pin a grimoire from **All grimoires**.
  - **All grimoires** follows Pinned. It lists the grimoires the user owns or has joined, newest activity first, including those with no open tasks. Each row has a pin, the grimoire's seal and name, its passage and open task counts, and when it was last active. The name opens Overview and carries the applicable **Shared**, **Shared by NAME**, **Resting** or **Deleted** marks.
  - Below the table, **New grimoire** sits on the left and **Show deleted grimoires** sits on the right. The Library has one browse layout at `/library`, with no `view` parameter.
  - If the user has no Life yet, opening the Library creates it. Opening the Library makes no model call.
- **Variations:**
  - **Show deleted grimoires** reveals deleted grimoires in the table with the **Deleted** mark. Their Overview offers **Restore**.
  - Entering a search replaces **Pinned** and **All grimoires** with results.
- **Next:**
  - `use_case_open_grimoire`: open a grimoire.
  - `use_case_find_grimoire`: search for a grimoire, passage or spell.
  - [`use_case_pin_grimoires`](#use_case_pin_grimoires): pin a grimoire and choose what its card shows.
  - `use_case_new_grimoire`: start a grimoire.
  - [`use_case_storage_unavailable`](when-things-go-wrong.md#use_case_storage_unavailable): the Library will not load.

## use_case_find_grimoire

The user searches across the Library and acts on matching spells in place.

- **Prerequisites:** `use_case_view_library`.
- **Steps:**
  - They press `/` to focus the search box or select “Find a grimoire or spell…”.
  - They type part of a grimoire or passage name, or part of a spell's text.
  - They open a matching grimoire or passage, or act on a matching spell in the results.
- **Outcome:**
  - While the search holds text, its results replace **Pinned** and **All grimoires**. The results update as the user pauses typing. The address saves the search as `?q=`, and opening that address restores the search.
  - Matching ignores case and marks the matching text. The results list matching grimoire names and group passage name matches and spell matches under “grimoire › passage”. A grimoire name opens Overview and a passage name opens its Passage page.
  - The search matches spell text in **Plain**, **Tasks**, **Notes**, **Tallies** and **Prophecies** passages. A Zotero Collection or Essay passage can match by its name. Search excludes Zotero references and essay contents.
  - Spells offer the same actions in the results as in their passage. The user can check off a task and use **Undo**, increment a tally, or edit a spell without leaving the results.
- **Variations:**
  - **Clear** or Escape in the search box empties it, removes `q` from the address and brings back **Pinned** and **All grimoires**.
  - The search omits grimoires closed to the user. A deleted grimoire can still match by name and carries the **Deleted** mark.
- **Next:**
  - `use_case_open_grimoire`: work in a matching grimoire.

## use_case_pin_grimoires

The user keeps their most-used grimoires in view and chooses which passages each card shows.

- **Prerequisites:** `use_case_view_library`.
- **Steps:**
  - In **All grimoires**, they choose the pin in a grimoire's row.
  - They drag a card by its handle above, below or beside another card, or focus its handle and use Up or Down to move it one place in reading order.
  - They can also choose a card's handle to open its move controls, select a grimoire under **Relative to**, and choose a direction.
  - They open **Shows** on a card and choose the passages to show.
- **Outcome:**
  - Pinning adds a card at the end of **Pinned** and fills the row's pin. A drop above or below another card puts the dragged card in its own row. A drop to the left or right pairs the two cards. On a wide screen, each row holds one full-width card or two side by side. On a narrow screen, cards stack in reading order.
  - Each card's heading row has a handle, the grimoire's seal, its name linked to Overview, a **Shows** menu and a filled pin. The menu defaults to the grimoire's pinned passages. The user can choose which of that grimoire's passages the card shows.
  - Clearing **Grimoire’s pinned passages** hides the passages. The user can then select individual passages or check **Grimoire’s pinned passages** again to follow the grimoire's pins.
  - For each shown passage, the card lists the same spells as the passage's pinned card on Overview, in the same order: its open tasks, its recurring tasks checked off in their current period, and its prophecies of today or later. The card doesn't cut the list short. Each tally shows today's total and an increment button. When the card shows several passages, each has a small heading.
  - The footer offers **Add** to the first shown passage using that passage's Add dialog and a link to open the grimoire.
  - Pins, their arrangement and the **Shows** choices belong to the user and persist after a reload. Grimoire members share pinned passages on Overview.
- **Variations:**
  - The user's own Life starts pinned. They can unpin it and pin it again like any other grimoire.
  - Choosing the filled pin on a card or in its table row removes the card and empties the row's pin. When the last card leaves **Pinned**, it tells the user to pin a grimoire from **All grimoires**.
  - Deleted grimoires and grimoires closed to the user are omitted from **Pinned**.
  - A card without a shown passage still links to the grimoire. **Add** requires a first shown passage that accepts spells.
  - The site refuses a custom selection of more than 200 passages and keeps the last saved selection.
- **Next:**
  - `use_case_open_grimoire`: open a pinned grimoire.
  - `use_case_pin_passages`: choose which passages appear in full on a grimoire's Overview.

## use_case_new_grimoire

The user starts a grimoire to learn, make or do something.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - In the Library, they choose **New grimoire** below **All grimoires**. The Template step shows Starter first, already chosen, and Blank below it. Each choice shows what it starts with and which passages it gives the grimoire.
  - They choose a template and select Next. The Details step names the chosen template and asks for the grimoire's name and an optional Why.
  - They give the grimoire a single-line name, optionally fill in up to 2,000 characters in Why, and choose Start grimoire.
- **Outcome:** the dialog closes and the Library stays visible while the grimoire is created. The trail band shows its loading indicator. The new grimoire's name and Overview appear together. The Why becomes the grimoire's starting context. The new grimoire appears first in **All grimoires**, in newest activity order.
  - Starter has Tasks, Ideas and Prophecies, in that order. Tasks is a task passage with three open one-off tasks: Add a task, Add an idea and Add a prophecy. They take task numbers 1 to 3. Ideas is an empty plain passage and Prophecies is an empty Prophecies passage. Tasks starts pinned.
  - Blank has no passages. Overview shows no pinned passages and no All passages table, only New passage.
- **Variations:**
  - Back returns to Template and keeps the chosen template, name and Why.
  - Cancelling the dialog with Cancel, the close button, Escape or a click outside creates nothing and spends nothing.
  - The site refuses a request for an unknown template without making a grimoire.
  - Life gets its passages when it is made for the account, as described in `use_case_life`.
  - The page is still loading when they choose New grimoire: it shows as unavailable until it can open the dialog, and then opens it when chosen, so no click is lost.
  - The server refuses the grimoire, because storage is unavailable or for any other reason: the Library comes back with Details open and the template, name and Why kept. The dialog says why nothing was saved ([`use_case_storage_unavailable`](when-things-go-wrong.md#use_case_storage_unavailable)). No grimoire is made.
- **Next:**
  - `use_case_new_grimoire_without_name`: the name is empty.

## use_case_new_grimoire_without_name

The user tries to start a grimoire without a name.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - They start a grimoire whose name is empty or only spaces.
- **Outcome:** the Details step stays open with a name error and keeps the chosen template and Why. No grimoire is made.
- **Next:**
  - `use_case_new_grimoire`: name it and start it again.

## use_case_new_grimoire_name_too_long

The site receives a grimoire start request with a name longer than 80 characters.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - A malformed request supplies a name longer than 80 characters.
  - The site refuses it before creating a grimoire.
- **Outcome:** the request fails with a shorter-name error. No grimoire is made. Spaces around the name don't count, and a name of exactly 80 characters is accepted.
- **Next:**
  - `use_case_new_grimoire`: give it a shorter name.

## use_case_open_grimoire

- **Prerequisites:** `use_case_view_library`.
- **Steps:** Choose a grimoire, then open a passage or choose Members from Overview. Use the link back to the grimoire to return.
- **Outcome:** The site header shows the grimoire's name with the breadcrumbs. The **Deleted** and sharing marks appear when applicable, next to the name on wide screens and below it on narrow screens. The people icon links to **Members**, and the gear opens **Grimoire settings**. A deleted grimoire also shows **Restore**. Overview sits in the page's ornate frame, with the grimoire's starting context at the top when it has one. **Pinned** shows the grimoire's pinned passages in full, in their pinned order, as `use_case_pin_passages` describes. One pinned passage fills the width of Pinned. On a wider screen, each row holds one full-width passage or two side by side. On a narrow screen, the passages stack in reading order. With none pinned, it says to pin a passage from All passages, unless the grimoire has no passage. A pinned passage's heading row holds a handle, its kind's glyph, its name, linked to its Passage page, its size and a filled pin. Under its spells, Add, named for the passage, such as "Add task to Tasks", opens the passage's Add dialog, with an empty field in focus. For a task passage, a cadence menu beside the field chooses whether the task is one-off or repeats daily, weekly or monthly. Add saves the spell and closes the dialog, and the page says it was added, with Undo, and the add earns its experience. The dialog refuses empty text, text that is too long and text the passage already has. It gives the reason and keeps the text. Before saving, Escape, Cancel, the close button or a click outside closes the dialog. Focus then returns to Add. A Prophecies passage's Add opens the Add prophecy dialog, which also chooses the prophecy's day. An essay and a Zotero Collection passage have no Add. The user checks off tasks in place. **Edit task** or **Edit spell** in the action menu opens a dialog with its current text in focus. Save closes the dialog after a successful edit. Cancel closes it without saving, and focus returns to the spell’s menu button. Prophecies use the Edit prophecy dialog. Spells added on the page stay in view. Outside a Prophecies passage, whose prophecies keep their day order, each spell has a handle, as on its Passage page: the user drags it to another place in the passage, or focuses it and uses the arrow keys, and the new order is saved for everyone in the grimoire. They can also drag a spell into another pinned passage that isn't a Prophecies, essay or Zotero Collection passage. While dragging, that passage is outlined and a line marks where the spell will land. The spell lands just before the spell it was dropped on, or at the end of a passage with no spells. A screen reader hears whether the move was saved, and a refused move gives the reason and keeps the spell where it was. Without a pointer, **Move task…** or **Move spell…** in the action menu moves it to the end of the chosen passage. A pinned Tasks passage shows its open tasks and its recurring tasks that are checked off in their current period, and counts only the open tasks. Recurring tasks show their repeat icons. Checking off a one-off task removes it from the pinned passage at once, moves focus to the next task's checkbox, and puts the task under Done on its Passage page. Checking off a recurring task keeps it in place, checked, with focus on its checkbox, and it reads as open again in its next period. While a check-off saves, the checkboxes keep focus and refuse another change. The Library's pinned grimoire cards show their passages the same way. A Prophecies passage shows its prophecies of today or later, and its Passage page keeps the past ones. An essay shows its word count and its top sections' names. A Zotero Collection passage shows its references, with the buried ones folded under Buried. Under Pinned, after an ornamented rule, **All passages** is a table of every passage in the grimoire, in the passages' order: each row's pin, its kind's glyph, its name, linked to its Passage page, and its size, which moves under the name on a narrow screen. **New passage**, under the table, opens a dialog that makes a passage, as [`use_case_set_up_passage`](passages.md#use_case_set_up_passage) describes, and then says which passage it made. A grimoire with no passage shows only New passage. The grimoire panel docks on wide screens and opens as a drawer on phones.
- **Variations:**
  - While Add or Edit saves a spell, the dialog shows that the save is in progress, keeps the draft read-only and stays open. If the save fails, the dialog gives the reason and returns focus to the draft so the user can try again. After a successful save, the pinned passage shows the result and offers Undo.
- **Next:**
  - `use_case_grimoire_panel`: open the grimoire's Timer.
  - [`use_case_invite_to_grimoire`](grimoire-members.md#use_case_invite_to_grimoire): invite someone from Members.
  - [`use_case_delete_grimoire`](grimoire-status.md#use_case_delete_grimoire): delete the grimoire.
  - `use_case_pin_passages`: choose which passages show in full.
  - [`use_case_grimoire_passages`](passages.md#use_case_grimoire_passages): change spells and use Undo or Redo.
- **Access:** Only the grimoire's owner and accepted members can open it.

## use_case_pin_passages

The user keeps the passages they work in most in full view on a grimoire's Overview, in the order they want.

- **Prerequisites:** `use_case_open_grimoire`.
- **Steps:**
  - In All passages, the user chooses a passage's pin, named such as "Pin Quotes".
  - They drag a pinned passage by its handle to an edge of another pinned passage, or choose its handle to open its move controls. Under **Relative to**, they select another passage and choose a direction. Up and Down on the handle move the passage one place in reading order.
  - They choose a pinned passage's filled pin, named such as "Unpin Quotes", or the filled pin in its row in All passages.
- **Outcome:** pinning shows the passage in full at the end of Pinned and fills its pin in All passages. Pinned passage cards use the same frame and heading layout as the Library's pinned grimoire cards. A drop above or below a passage opens a full-width row above or below its row. A drop to the left or right pairs the passages side by side. Each passage in the pair is only as tall as its own contents. The drop zones extend past the passages’ edges. While dragging, a line marks the visible edge of the target passage. When the target already has a neighbor, that neighbor gets its own row. A screen reader hears whether the arrangement was saved. Unpinning takes the passage out of Pinned, empties its pin in All passages, and moves focus to that pin when the pinned passage's own pin was chosen. Pinned says how many passages it holds, and, with none, how to pin one from All passages. Each change shows at once, before the server replies; a refused change puts Pinned back as it was and shows the reason. Pins and their arrangement are shared by everyone in the grimoire and kept after a reload. A grimoire's first passage starts pinned, and a passage made later, or moved in from another grimoire, starts unpinned. Pinning makes no model request and earns no experience.

## use_case_grimoire_panel

The user opens the Timer from beside the grimoire's pages.

- **Prerequisites:** `use_case_open_grimoire`.
- **Steps:** Open the grimoire panel.
- **Outcome:** the grimoire panel has no heading. Its top band holds its toggle. The panel starts closed and shows the current timer directly on Overview, Members and non-Essay Passage pages. On an essay's pages, the **Essay** and **Timer** tabs appear, and the panel opens on the last tab chosen in this browser, or on Essay. While the timer runs, a button above the tabs shows the time left and opens the Timer tab.

## use_case_life

Every user has one Life, a grimoire for the things they do every day.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - They go to the Library.
  - They open Life from its card in **Pinned** or its row in **All grimoires**.
- **Outcome:** a user signing in or signing up without a Life gets one, named Life, with an empty Tasks passage, Ideas passage and Prophecies passage, in that order. They can rename or retype those passages. Later sign-ins keep their one Life and their passage choices.
  - Their own Life starts pinned in the Library and has a sun on its seal. Its row in **All grimoires** follows the same activity order as other rows.
  - Members can join Life, and any of its tasks can be made to repeat daily, weekly or monthly. Life stays Active and its settings omit **Delete**.
- **Variations:**
  - They can unpin Life like any other grimoire and still open it from **All grimoires**. Later sign-ins keep their pin choice.
- **Next:**
  - [`use_case_recurring_tasks`](tasks.md#use_case_recurring_tasks): make tasks repeat daily, weekly or monthly.

## use_case_rename_grimoire

Anyone in the grimoire, its owner or an accepted member, changes the grimoire name in Grimoire settings.

- **Prerequisites:** signed in as the grimoire's owner or one of its members.
- **Steps:** open **Grimoire settings** from the gear on Overview, enter the name, then choose **Save name** or press Enter.
- **Outcome:** the trimmed name is saved and appears as the grimoire’s name in the Library. A notification at the bottom confirms the save. Cancel name edit, the close button, Escape, or a click outside discards the draft. Closing the dialog returns focus to the gear. A name must fit on one line, contain no control characters, and have 1 to 80 characters. If the site refuses the name, it keeps the draft for another try. Pending saves prevent duplicate submissions and cancellation. Everyone in the grimoire sees the new name. Other users, a pending invitee or removed member included, cannot rename the grimoire.

## use_case_tailored_grimoire_overviews

- **Steps:** Open an Active grimoire, then a deleted one.
- **Outcome:** each grimoire's Overview shows its passages' sections. A deleted grimoire's Overview shows **Deleted** and offers **Restore**.
