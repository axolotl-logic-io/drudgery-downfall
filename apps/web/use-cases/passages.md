# Passages

The conventions for these cases are in [the index](README.md#conventions). A passage is a named place in a grimoire for spells, Zotero references or an essay. An ordinary passage has one kind, such as plain, task, quick note, tally or prophecy. Each spell takes its passage’s kind. The Starter template and Life have Tasks, Ideas and Prophecies passages. The Blank template starts without passages.

## use_case_grimoire_passages

The user keeps a passage's spells by hand.

- **Prerequisites:** [`use_case_open_grimoire`](library-and-grimoires.md#use_case_open_grimoire).
- **Steps:**
  - The user opens one of the grimoire's passages from Overview.
  - They search the passage, add a spell, edit one, reorder them, move one to another passage, or remove one.
- **Outcome:** the passage's page, in the same frame as Overview, starts with the passage's name and size and a gear that opens the Passage settings dialog. Under them, a search box named for the passage, such as "Search or add a task to Tasks", narrows the passage to the spells that contain its text and marks the match in each. Enter adds the text as a new spell, unless a spell with the same text is already there; then the box says so and adds nothing. Escape empties the box. On a task passage, the cadence menu beside Add chooses whether the task being added is one-off or repeats daily, weekly or monthly. The page shows spells in their saved order. Actions use **task** in Tasks passages, **prophecy** in Prophecies passages and **spell** in other editable passages.
- **Edit:** On the Passage page and Overview, choose the spell's text or choose **Edit spell** in its action menu. Both open the same dialog. Choose **Save** to keep the change or **Cancel** or Escape to discard the draft. If the site refuses the edit, the dialog keeps the draft and shows the reason. A prophecy opens **Edit prophecy**.
- **Order and navigation:** Drag a handle to reorder spells, or focus it and use the arrow keys; the handles stay in view, and go while a search narrows the passage. The spells show their new order in place. Dropping a spell back in the same place leaves the order as it was and shows no message. The passage’s name ends the breadcrumbs. The grimoire’s name links back to Overview. On phones, Home is hidden. The action menu starts with Edit. It also offers **Split spell**, **Move spell…** and **Remove spell**. A checked-off task can be edited from its menu and has no **Split**. Read-only references have no **Edit**. A moved spell takes the destination passage's kind, as `use_case_passage_kinds` describes. A refused change keeps the passage as it was and shows the reason. Everyone in the grimoire shares its passages; other users cannot read or change them. These controls make no model request.
- **Move:** **Move spell…** opens a dialog that quotes the spell. **Grimoire** starts on this grimoire and lists the Active grimoires open to the user. **Passage** starts on the first available passage and leaves out the source passage. The dialog says what happens to the task number. A successful move closes the dialog and puts the spell at the end of the chosen passage. A refused move leaves the dialog open with the reason. **Cancel** or Escape makes no change. A task moving between task passages in different grimoires gets the next task number and keeps its repeat, checkmarks and streak.
- **Undo and Redo:** After Undo, the notification at the bottom offers **Redo** to reapply the spell change. Redo keeps the spell’s identity and the original check-off credit. The notification offers Undo again after Redo. A newer change in an affected passage makes the earlier Redo unavailable.
- **Next:**
  - `use_case_split_spell`: break a spell into smaller ones.
  - `use_case_passage_kinds`: change a passage's kind.
  - `use_case_move_passage`: move a passage to another grimoire.
  - [`use_case_change_tasks`](tasks.md#use_case_change_tasks): check off tasks.

## use_case_set_up_passage

The user adds a passage to a grimoire and sets it up.

- **Prerequisites:** [`use_case_open_grimoire`](library-and-grimoires.md#use_case_open_grimoire).
- **Steps:**
  - The user chooses New passage under All passages on Overview.
  - In the dialog's first step, Kind, they choose the passage's kind: Tasks, Plain, Notes, Tallies, Prophecies, Schedule, Zotero Collection or Essay. Tasks is chosen at first.
  - They choose **Next**.
  - In the second step, Details, they name the passage and choose **Create passage**.
  - Optional: later, they open the Passage settings dialog with the gear on its page and change the passage's name, kind or grimoire.
- **Name conflicts:** when another passage in the grimoire already uses the name, the site refuses to create or rename the passage and keeps the typed name in the form. It ignores case and surrounding spaces and shows the grimoire and the existing passage's name, such as “Life already has a passage named Tasks.” Passages in different grimoires can share a name.
- **Settings:** the Passage settings dialog holds the passage's name, kind and grimoire, then **Save passage**. Saving closes the dialog and returns focus to the gear. The notification at the bottom says the passage was saved. A refused save keeps the dialog open with the draft and the reason. Escape or the close button closes it with no change.
- **Outcome:** the dialog closes, the notification at the bottom names the new passage, and the passage appears in All passages on Overview, after the grimoire's other passages, unpinned unless it is the grimoire's first passage. Each kind in the dialog says what its passage holds. Marks at the top of the dialog show which of its two steps is open, and the second step's title names the chosen kind, such as "New passage · Tallies". **Back** returns to the first step with the kind still chosen. Escape, the close button or a click outside the dialog closes it with no new passage. Shared actions and feedback use the passage kind’s term for its entries. A name that is empty, longer than one line or too long is refused with the reason, and the dialog keeps the draft. Everyone in the grimoire sees the same passage.
- **Next:**
  - `use_case_prophecies_passages`: keep the days of deadlines and birthdays in a Prophecies passage.
  - [`use_case_schedule_activity`](activities.md#use_case_schedule_activity): keep weekly activity hours in a Schedule passage.
  - [`use_case_connect_zotero`](zotero.md#use_case_connect_zotero): make a Zotero Collection passage, the dialog's seventh kind, instead.
  - [`use_case_create_essay`](essays.md#use_case_create_essay): make an Essay, the dialog's seventh kind, instead.

## use_case_split_spell

The user breaks a spell that is too big into smaller ones, such as a task that is really three tasks.

- **Prerequisites:** `use_case_grimoire_passages`, with a spell in a passage.
- **Steps:**
  - The user chooses **Split spell** in the spell's action menu.
  - They write the first part in the first field and the second part in the second.
  - Optional: they add more parts, such as with Add another spell, and write in them.
  - They choose to split the spell into that many spells.
- **Outcome:** a dialog shows the spell's text and two empty, numbered fields, with the cursor in the first. Each add adds a numbered field, up to 20 in all, and moves the cursor to it. Beyond two, each part has a button to remove it. Pasting several lines into a one-line field makes a part of each line. The submit button names the number of spells the split makes. Splitting a task uses labels such as **Split task** and **Split into 2 tasks**. A part that is empty or too long for the passage's kind is refused with the reason, the cursor moves to it, and the dialog keeps every part. A saved split puts the parts in the spell's place, in order, and the notification at the bottom says how many spells it made. The first part keeps the spell's place, task number and tally counts. Each other part is a new spell: a new task takes the next task number and repeats as the split task did, and a new tally starts with no counts. Each new part earns the experience of adding a spell. Undo puts the spell back as it was and removes the other parts, unless one of them has changed since. Escape, Cancel, the close button or a click outside the dialog closes it with no change. While the split saves, the dialog stays open and refuses duplicate submissions. A checked-off task can't be split. Everyone in the grimoire sees the split; other users cannot split the grimoire's spells.
- **Next:**
  - [`use_case_change_tasks`](tasks.md#use_case_change_tasks): check off the new tasks one at a time.

## use_case_passage_kinds

The user changes a passage's kind, or moves a spell to a passage of another kind.

- **Prerequisites:** `use_case_grimoire_passages`, with a spell in a passage.
- **Steps:**
  - The user opens the passage's settings, chooses another kind and saves.
  - Or the user opens **Move spell…**, chooses a passage of another kind and confirms. When the destination is a Prophecies passage and the spell is not already a prophecy, the day dialog opens next.
- **Outcome:** every spell in the passage, or the moved spell, takes the new kind and keeps its text and place. A task has a square check-off control and a task number. A quick note shows the date it was added. A tally shows its counts, as `use_case_tally_passages` describes, and gets them back on becoming a tally again. A prophecy shows its leaf and when it is, as `use_case_prophecies_passages` describes. A passage changed to Prophecies gives every spell today's grimoire day, and a spell moved into a Prophecies passage changes only after the user saves its day in the second dialog. A prophecy moved from one Prophecies passage to another keeps its day and moves at once, with no day dialog. That dialog starts on the destination grimoire’s today. **Cancel** moves nothing. A prophecy that leaves Prophecies drops its day. A plain spell shows only its text. A checked-off task that stops being a task takes back its experience, as unchecking does. A plain spell, task, tally or prophecy holds one line of 1 to 200 characters; a quick note holds 1 to 1000 characters across lines. When any spell is too long for the new kind, the site refuses the change, says why and changes nothing.

## use_case_move_passage

The user moves a passage with all its spells to another grimoire.

- **Prerequisites:** Both grimoires are open to the user. The destination grimoire is Active. The passage kind is Plain, Tasks, Notes, Tallies or Prophecies.
- **Steps:**
  - On the passage page, the user opens **Passage settings**.
  - They choose the destination in **Grimoire**, after **Kind**. The notice names both grimoires and says how many spells go with the passage.
  - They choose **Save passage**.
- **Name conflicts:** when the destination grimoire already has a passage with the passage’s name, the site refuses the move and changes nothing, such as “Learn Portuguese already has a passage named Tasks.” The user can rename the passage in the same form.
- **Outcome:** The passage and its spells move to the end of the destination grimoire’s passages. The site opens the passage there. The destination grimoire’s members can see it. The source grimoire’s members need access to the destination to see it. Tasks get the next task numbers in passage order and keep their repeats, checkmarks and streaks. The **Grimoire** field is unavailable for Zotero Collection passages and Essays.

## use_case_tally_passages

The user counts something every day, such as words written, mantras recited or books read.

- **Prerequisites:** `use_case_set_up_passage`, with a passage of the kind Tallies.
- **Steps:**
  - They add a tally to the passage, named for what it counts.
  - They choose Increment on its card, enter an amount and add it.
  - They choose Edit today, enter today's new day total and save it.
- **Outcome:** each tally is a card: its name, its day total for today in large type, a bar for each of its last seven grimoire days by the size of that day's total, and its total over every day. Increment adds the amount to today's day total; Edit today replaces it. The card follows at once, before the server replies; if the server refuses the change, the card goes back, the field opens again with the amount, and the page says why. Both take any number with up to 12 digits before the decimal point and 6 after, fractional or negative; anything else is refused with the reason, and the field keeps it. Numbers show decimal places only when they aren't 0, so 2.50 shows as 2.5 and 3.0 as 3. A below-zero day's bar has the danger color. Escape or Cancel closes the field without saving. The tally's name opens the Edit spell dialog. The card's menu offers **Edit spell**, **Split spell**, **Move spell…** and **Remove spell**. A removed tally that is restored by Undo has its counts again. Changing a tally earns no experience; adding one earns the experience of adding a spell. Everyone in the grimoire shares its tallies, with days in the owner's time zone; other users cannot read or change them.

## use_case_prophecies_passages

The user keeps the days of things coming up, such as deadlines, meetings and birthdays, in a Prophecies passage.

- **Prerequisites:** `use_case_set_up_passage`, with a passage of the kind Prophecies.
- **Steps:**
  - On the passage's page, they type a prophecy's text in the search box and choose Add or press Enter.
  - In the Add prophecy dialog, they choose the prophecy's day in the calendar and choose **Add prophecy**.
  - Optional: they choose a prophecy's leaf, choose another day and choose **Save**.
- **Outcome:** each spell is a prophecy: one line of 1 to 200 characters with a day. The passage shows its prophecies in day order, and prophecies on the same day in the order they were added; it has no reorder handles. Beside each prophecy's text is a calendar leaf with its month over its day of the month, and under the text is when it is: "Today", the weekday and "in N days" this week and the next, "in N weeks" or "in N months" further off, with the year first when it isn't this year. A prophecy on today is highlighted and its text is bold. Past prophecies, those before today's grimoire day, sit muted under a closed **Past** fold at the top of the passage, with their count, oldest first, and each says how many days ago it was; the search narrows the fold too. A screen reader can identify the fold by its Past label and count.
  - The Add prophecy dialog, titled "Add prophecy to" and the passage's name, holds the box's text in its Text field and a calendar that starts on Monday, with today chosen, marked and in focus. The arrow keys move a day or a week, Page Up and Page Down a month, and Enter or Space chooses the day in focus; the month buttons turn the calendar a month. Under the calendar, the chosen day shows on a leaf and in words. A screen reader hears each day's full date, and whether it is today or chosen. The dialog moves neither the page nor its scroll position, and fits a 320 px screen.
  - **Add prophecy** closes the dialog, empties the search box and focuses it, and highlights the new prophecy in its place. The notification at the bottom names the prophecy's day and offers Undo. A prophecy added before today opens the Past fold to show it. A prophecy with the same text and the same day as another is refused; the dialog stays open and says why. Escape, Cancel, the close button or a click outside closes the dialog, adds nothing and keeps the box's text.
  - A prophecy's leaf opens the Edit prophecy dialog, which saves its new day with **Save**. The prophecy's text and **Edit prophecy** open the same dialog. Adding a prophecy earns the experience of adding a spell; changing its day earns none. A split prophecy's new prophecies keep its day. Days follow the grimoire owner's time zone, so a prophecy becomes past when its day ends there. Everyone in the grimoire shares its prophecies; other users cannot read or change them. These controls make no model request.
- **Next:**
  - [`use_case_home_prophecies`](home.md#use_case_home_prophecies): see every prophecy coming up on Home.
  - [`use_case_home_add_prophecy`](home.md#use_case_home_add_prophecy): add a prophecy from Home without opening its grimoire.
  - `use_case_quick_add`: add a prophecy from any page.

## use_case_quick_add

The user adds a short thought to a grimoire from the site panel.

- **Prerequisites:** [`use_case_life`](library-and-grimoires.md#use_case_life) or another Active grimoire open to the signed-in user, their own or one they are a member of.
- **Steps:**
  - They open the site panel and choose Quick Add. On a phone the panel closes; docked beside the page on a wide screen, it stays open. The Quick Add dialog opens.
  - They choose the grimoire and one of its passages, write the text and choose Add.
  - Into a task passage, they can choose **Add it checked off** for a task already done.
  - Into a Prophecies passage, Quick Add moves to its second step, Date. They choose the prophecy's day in its calendar and choose **Add prophecy**, or choose **Back** to change the text.
- **Outcome:** the dialog offers their Active grimoires, newest first. On a grimoire's page that grimoire is chosen; elsewhere the newest is. Type in the grimoire or passage field to find a choice by name. Passage choices show their kind. With no Active grimoire, the dialog says so and links to the Library. The text field is labeled **Task** for a Tasks passage, **Prophecy** for a Prophecies passage and **Spell** for other passages. The text becomes a spell at the top of the chosen passage, with the passage's kind. A task added checked off is checked off as checking it off in its passage does: it counts as checked off today, earns Checking off as well as Adding, leaves the grimoire's open tasks, and its passage's Undo unchecks it. Only a task passage offers the choice, which stays as it was for the next text. The Date step shows the text, a calendar with the grimoire's today chosen and in focus, and the chosen day on a leaf and in words, inside the same dialog; **Back** returns to the text with the text kept. Saving clears the text at once, before the server replies, and keeps the grimoire and passage chosen. A dismissible notification at the bottom of the dialog says where the text went and whether it was checked off. The notification leaves the dialog and its controls in place. Focus moves to the text field when they choose Add. If the server refuses the save, the dialog says why and restores the submitted text if the field is empty. If the user has started another draft, that draft stays. Quick Add takes 1 to 1000 characters once trimmed, and a plain, task or Prophecies passage takes one line of up to 200; empty or longer text is refused with the reason, and the text stays. Closing the dialog returns focus to the site panel's button, or to Quick Add when the panel is docked. Another user can't add to the grimoire. Saving makes no model request.
