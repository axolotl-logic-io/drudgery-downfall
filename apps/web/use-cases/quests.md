# Grimoires

The conventions for these cases are in [the index](README.md#conventions).

## use_case_view_quests

The user looks over their grimoires to find the one they want.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - They go to Grimoires.
<<<<<<< HEAD
- **Outcome:** the trail band reads Grimoires. Unanswered invitations appear first, each with Accept and Decline ([`use_case_accept_pending_quest`](quest-members.md#use_case_accept_pending_quest)). The finder card holds the search, two browse buttons and New grimoire at the bottom right (`use_case_new_quest`). The page uses the available width with a small gutter on each side. Grimoires sits to the left of Open tasks when both sections fit without wrapping their text. Otherwise Open tasks moves below Grimoires. Tasks Available opens by default. It shows Active grimoires with open tasks and lets the user check those tasks off in place. A checked-off task leaves Open tasks and the page offers **Undo**. All Grimoires shows their grimoires and those they belong to, of every status, including grimoires with no open tasks. The same compact grimoire rows appear in browse and search. Their own Life comes first when it matches. Each grimoire opens on Overview and shows its seal, open task count, activity and any status or sharing details. All Grimoires and the grimoire name search mark deleted grimoires **Deleted**. Their Overview offers **Restore**. Opening the page creates nothing but their Life, if they have none yet, and makes no model call.
=======
- **Outcome:** the trail band reads Grimoires. Unanswered invitations appear first, each with Accept and Decline ([`use_case_accept_pending_quest`](quest-members.md#use_case_accept_pending_quest)). The finder card holds the search, two browse buttons and New grimoire at the bottom right (`use_case_new_quest`). The page uses the available width with a small gutter on each side. Grimoires sits to the left of Open tasks when both sections fit without wrapping their text. Otherwise Open tasks moves below Grimoires. Tasks Available opens by default. It shows Active grimoires with open tasks and lets the user check those tasks off in place. A checked-off task leaves Open tasks and the page offers **Undo**. All Grimoires shows their grimoires and those they belong to, of every status, including grimoires with no open tasks. The same compact grimoire rows appear in browse and search. Their own Life comes first when it matches. Each grimoire opens on Overview and shows its seal, open task count, activity and any status or sharing details. All Grimoires and quest-name search mark deleted grimoires **Deleted**. Their Overview offers **Restore**. Opening the page creates nothing but their Life, if they have none yet, and makes no model call.
>>>>>>> f98e8f63bc238ecac98140dcdd91a9164f0b2237
- **Next:**
  - `use_case_open_quest`: work on one of them.
  - `use_case_find_quest`: search for a grimoire or a task.
  - `use_case_new_quest`: start another.
  - [`use_case_storage_unavailable`](when-things-go-wrong.md#use_case_storage_unavailable): the grimoire list will not load.

## use_case_find_quest

The user searches for a grimoire or a task and checks a task off where it is found.

- **Prerequisites:** `use_case_view_quests`.
- **Steps:**
  - On Grimoires, they press / or choose the search, and type part of a grimoire's name or a task's text.
  - They check off a task in the results, or open its grimoire.
- **Outcome:** as they pause typing, the results update in place across both browse views. The search stays in the address as `?q=`. Grimoires lists the grimoires open to them whose names hold the search, of any status, their Life included. Tasks lists the tasks of their grimoires whose text holds the search, from task passages only, with how many are open and how many were done today. Grimoires sits to the left of Tasks when both sections fit without wrapping their text. Otherwise Tasks moves below Grimoires. Passages and other spells are never searched. Matching ignores case, and the matching text is marked. Each task shows its grimoire, a recurring task how often it repeats and its streak, and Open leads to its grimoire. Its checkbox checks it off or unchecks it in place and the page offers **Undo**. One-off tasks checked off before today are folded under Show N tasks checked off earlier. Clear, or Escape in the search, empties it and brings back the last browse view.

## use_case_new_quest

The user starts a grimoire to learn, make or do something.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - On Grimoires, they choose New grimoire at the bottom right of the finder. The Template step shows Starter first, already chosen, and Blank below it. Each choice shows what it starts with and which passages it gives the grimoire.
  - They choose a template and select Next. The Details step names the chosen template and asks for the grimoire's name and an optional Why.
  - They name the grimoire, optionally fill in Why, and choose Start grimoire.
- **Outcome:** the dialog closes and Grimoires stays visible while the grimoire is created. The trail band shows its loading indicator. The new grimoire's name and Overview appear together. The Why becomes the grimoire's starting context. The grimoire is listed first under Active on Grimoires.
  - Starter has Tasks, Ideas and Prophecies, in that order. Tasks is a task passage with three open one-off tasks: Add a task, Add an idea and Add a prophecy. They take task numbers 1 to 3. Ideas is an empty plain passage and Prophecies is an empty Prophecies passage. Tasks starts pinned.
  - Blank has no passages. Overview shows no pinned passages and no All passages table, only New passage.
- **Variations:**
  - Back returns to Template and keeps the chosen template, name and Why.
  - Cancelling the dialog with Cancel, the close button, Escape or a click outside creates nothing and spends nothing.
  - The site refuses a request for an unknown template without making a grimoire.
  - Life gets its passages when it is made for the account, as described in `use_case_life`.
  - The page is still loading when they choose New grimoire: it shows as unavailable until it can open the dialog, and then opens it when chosen, so no click is lost.
  - The server refuses the grimoire, because storage is unavailable or for any other reason: Grimoires comes back with Details open and the template, name and Why kept. The dialog says why nothing was saved ([`use_case_storage_unavailable`](when-things-go-wrong.md#use_case_storage_unavailable)). No grimoire is made.
- **Next:**
  - `use_case_new_quest_without_name`: the name is empty.

## use_case_new_quest_without_name

The user tries to start a grimoire without a name.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - They start a grimoire whose name is empty or only spaces.
- **Outcome:** the Details step stays open with a name error and keeps the chosen template and Why. No grimoire is made.
- **Next:**
  - `use_case_new_quest`: name it and start it again.

## use_case_new_quest_name_too_long

The site receives a grimoire start request with a name longer than 80 characters.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - A malformed request supplies a name longer than 80 characters.
  - The site refuses it before creating a grimoire.
- **Outcome:** the request fails with a shorter-name error. No grimoire is made. Spaces around the name don't count, and a name of exactly 80 characters is accepted.
- **Next:**
  - `use_case_new_quest`: give it a shorter name.

## use_case_open_quest

- **Prerequisites:** `use_case_view_quests`.
- **Steps:** Choose a grimoire, then open a passage or choose Members from Overview. Use the link back to the grimoire to return.
<<<<<<< HEAD
- **Outcome:** Overview sits in the page's ornate frame. It shows the grimoire's name with its status and privacy on the same line, wrapping under it on a narrow screen. Under the name, **Pinned** shows the grimoire's pinned passages in full, in their pinned order, as `use_case_pin_lists` describes. One pinned passage fills the width of Pinned. On a wider screen, each row holds one full-width passage or two side by side. On a narrow screen, the passages stack in reading order. With none pinned, it says to pin a passage from All passages, unless the grimoire has no passage. A pinned passage's heading row holds a handle, its type's glyph, its name, linked to its Passage page, its size and a filled pin. Under its spells, Add, named for the passage, such as "Add task to Tasks", opens the passage's Add dialog, with an empty field in focus. For a task passage, a cadence menu beside the field chooses whether the task is one-off or repeats daily, weekly or monthly. Add saves the spell and closes the dialog, and the page says it was added, with Undo, and the add earns its experience. The dialog refuses empty text, text that is too long and text the passage already has. It gives the reason and keeps the text. Before saving, Escape, Cancel, the close button or a click outside closes the dialog. Focus then returns to Add. A Prophecies passage's Add opens the Add prophecy dialog, which also chooses the prophecy's day. An essay and a Zotero Collection passage have no Add. The user checks off tasks in place. **Edit task** or **Edit spell** in the action menu opens a dialog with its current text in focus. Save closes the dialog after a successful edit. Cancel closes it without saving, and focus returns to the spell’s menu button. Prophecies use the Edit prophecy dialog. Spells added on the page stay in view. Outside a Prophecies passage, whose prophecies keep their day order, each spell has a handle, as on its Passage page: the user drags it to another place in the passage, or focuses it and uses the arrow keys, and the new order is saved for everyone in the grimoire. A pinned Tasks passage shows and counts only open tasks. Recurring tasks show their repeat icons. Checking off any task removes it from the pinned passage at once and puts it under Done on its Passage page. A recurring task reappears on Overview in its next period. A Prophecies passage shows its prophecies of today or later, and its Passage page keeps the past ones. An essay shows its word count and its top topics' names. A Zotero Collection passage shows its references, with the buried ones folded under Buried. Under Pinned, after an ornamented rule, **All passages** is a table of every passage in the grimoire, in the passages' order: each row's pin, its type's glyph, its name, linked to its Passage page, and its size, which moves under the name on a narrow screen. **New passage**, under the table, opens a dialog that makes a passage, as [`use_case_set_up_list`](lists.md#use_case_set_up_list) describes, and then says which passage it made. A grimoire with no passage shows only New passage. In the Overview heading, the people icon links to **Members**. The gear beside it opens **Grimoire settings**. The grimoire panel docks on wide screens and opens as a drawer on phones.
=======
- **Outcome:** Overview sits in the page's ornate frame. It shows the grimoire's name with its status and privacy on the same line, wrapping under it on a narrow screen. Under the name, **Pinned** shows the grimoire's pinned passages in full, in their pinned order, as `use_case_pin_lists` describes. One pinned passage fills the width of Pinned. On a wider screen, each row holds one full-width passage or two side by side. On a narrow screen, the passages stack in reading order. With none pinned, it says to pin a passage from All passages, unless the grimoire has no passage. A pinned passage's heading row holds a handle, its type's glyph, its name, linked to its Passage page, its size and a filled pin. Under its spells, Add, named for the passage, such as "Add task to Tasks", opens the passage's Add dialog, with an empty field in focus. For a task passage, a cadence menu beside the field chooses whether the task is one-off or repeats daily, weekly or monthly. Add saves the spell and closes the dialog, and the page says it was added, with Undo, and the add earns its experience. The dialog refuses empty text, text that is too long and text the passage already has. It gives the reason and keeps the text. Before saving, Escape, Cancel, the close button or a click outside closes the dialog. Focus then returns to Add. A Prophecies passage's Add opens the Add prophecy dialog, which also chooses the prophecy's day. An essay and a Zotero Collection passage have no Add. The user checks off tasks in place. **Edit task** or **Edit spell** in the action menu opens a dialog with its current text in focus. Save closes the dialog after a successful edit. Cancel closes it without saving, and focus returns to the spell’s menu button. Prophecies use the Edit prophecy dialog. Spells added on the page stay in view. Outside a Prophecies passage, whose prophecies keep their day order, each spell has a handle, as on its Passage page: the user drags it to another place in the passage, or focuses it and uses the arrow keys, and the new order is saved for everyone in the grimoire. A pinned passage shows only what is still open. A task passage shows its open one-off tasks and its recurring tasks, each recurring task with its repeat icon, and counts the open ones. A one-off task checked off there leaves the pinned passage at once, and its Passage page keeps it under Done; a recurring task stays in its place, struck through until its next period. A Prophecies passage shows its prophecies of today or later, and its Passage page keeps the past ones. An essay shows its word count and its top topics' names. A Zotero Collection passage shows its references, with the buried ones folded under Buried. Under Pinned, after an ornamented rule, **All passages** is a table of every passage in the grimoire, in the passages' order: each row's pin, its type's glyph, its name, linked to its Passage page, and its size, which moves under the name on a narrow screen. **New passage**, under the table, opens a dialog that makes a passage, as [`use_case_set_up_list`](lists.md#use_case_set_up_list) describes, and then says which passage it made. A grimoire with no passage shows only New passage. In the Overview heading, the people icon links to **Members**. The gear beside it opens **Grimoire settings**. The grimoire panel docks on wide screens and opens as a drawer on phones.
>>>>>>> f98e8f63bc238ecac98140dcdd91a9164f0b2237
- **Variations:**
  - While Add or Edit saves a spell, the dialog shows that the save is in progress, keeps the draft read-only and stays open. If the save fails, the dialog gives the reason and returns focus to the draft so the user can try again. After a successful save, the pinned passage shows the result and offers Undo.
- **Next:**
  - `use_case_quest_panel`: open the grimoire's Timer.
  - [`use_case_invite_to_quest`](quest-members.md#use_case_invite_to_quest): invite someone from Members.
  - [`use_case_delete_quest`](quest-status.md#use_case_delete_quest): delete the grimoire.
  - `use_case_pin_lists`: choose which passages show in full.
  - [`use_case_quest_lists`](lists.md#use_case_quest_lists): change spells and use Undo or Redo.
- **Access:** Only the grimoire's owner and accepted members can open it.

## use_case_pin_lists

The user keeps the passages they work in most in full view on a grimoire's Overview, in the order they want.

- **Prerequisites:** `use_case_open_quest`.
- **Steps:**
  - In All passages, the user chooses a passage's pin, named such as "Pin Quotes".
  - They drag a pinned passage by its handle to an edge of another pinned passage, or choose the source handle and then a placement button on the target passage. Up and Down on the handle move the passage one place in reading order.
  - They choose a pinned passage's filled pin, named such as "Unpin Quotes", or the filled pin in its row in All passages.
- **Outcome:** pinning shows the passage in full at the end of Pinned and fills its pin in All passages. A drop above or below a passage opens a full-width row above or below its row. A drop to the left or right pairs the passages side by side. Each passage in the pair is only as tall as its own contents. The drop zones extend past the passages’ edges. While dragging, a line marks the visible edge of the target passage. When the target already has a neighbor, that neighbor gets its own row. A screen reader hears whether the arrangement was saved. Unpinning takes the passage out of Pinned, empties its pin in All passages, and moves focus to that pin when the pinned passage's own pin was chosen. Pinned says how many passages it holds, and, with none, how to pin one from All passages. Each change shows at once, before the server replies; a refused change puts Pinned back as it was and shows the reason. Pins and their arrangement are shared by everyone in the grimoire and kept after a reload. A grimoire's first passage starts pinned, and a passage made later, or moved in from another grimoire, starts unpinned. Pinning makes no model request and earns no experience.

## use_case_quest_panel

The user opens the Timer from beside the grimoire's pages.

- **Prerequisites:** `use_case_open_quest`.
- **Steps:** Open the grimoire panel.
<<<<<<< HEAD
- **Outcome:** the grimoire panel has no heading. Its top band holds its toggle. The panel starts closed and shows the current timer directly on Overview, Members and non-Essay Passage pages. On an essay's pages, the **Essay** and **Timer** tabs appear, and the panel opens on the last tab chosen in this browser, or on Essay. While the timer runs, a button above the tabs shows the time left and opens the Timer tab.
=======
- **Outcome:** the grimoire panel has no heading. Its top band holds its toggle. The **Timer** tab holds the grimoire's Timer. On an essay's pages, an **Essay** tab comes first and the panel opens on the tab last chosen in this browser, or on Essay. While the grimoire's Timer runs, a button above the tabs shows the time left and opens the Timer tab.
>>>>>>> f98e8f63bc238ecac98140dcdd91a9164f0b2237

## use_case_life

Every user has one Life, a grimoire for the things they do every day.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - They go to Grimoires.
  - On Grimoires, they open Life from its row.
- **Outcome:** a user signing in or signing up without a Life gets one, named Life, with an empty Tasks passage, Ideas passage and Prophecies passage, in that order. They never have two. They are ordinary passages, which the user can rename or retype, and signing in again never adds them back. On Grimoires, its row comes first under Active, whatever the sort, with a sun on its seal and a small pin, named Pinned, beside its name. Like any row, it shows its open tasks and how long ago something last happened in it, and the whole row opens it. Members can join Life, and any of its tasks can be made to repeat daily, weekly or monthly. Life stays Active and its settings omit **Delete**.
- **Next:**
  - [`use_case_recurring_tasks`](tasks.md#use_case_recurring_tasks): make tasks repeat daily, weekly or monthly.

## use_case_rename_quest

Anyone in the grimoire, its owner or an accepted member, changes the grimoire title in Grimoire settings.

- **Prerequisites:** signed in as the grimoire's owner or one of its members.
- **Steps:** open **Grimoire settings** from the gear on Overview, enter the title, then choose **Save title** or press Enter.
- **Outcome:** the trimmed title is saved and appears as the grimoire’s heading in the grimoire list. A notification at the bottom confirms the save. Cancel title edit, the close button, Escape, or a click outside discards the draft. Closing the dialog returns focus to the gear. Empty names and names longer than 80 characters are refused; failures retain the draft for retry. Pending saves prevent duplicate submissions and cancellation. Everyone in the grimoire sees the new name. Other users, a pending invitee or removed member included, cannot rename the grimoire.

## use_case_tailored_quest_overviews

- **Steps:** Open an Active grimoire, then a deleted one.
- **Outcome:** each grimoire's Overview shows its passages' sections. A deleted grimoire's Overview shows **Deleted** and offers **Restore**.
