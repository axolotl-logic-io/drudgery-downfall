# Spells

A spell is a scrit in a spell passage ([`use_case_list_types`](lists.md#use_case_list_types)). On a Spells passage, each spell has check-off controls and a spell number.

## use_case_change_tasks

The user checks off, unchecks and edits the grimoire's spells.

- **Prerequisites:** [`use_case_open_quest`](quests.md#use_case_open_quest), with spells in a passage.
- **Steps:**
  - The user opens a passage that holds spells.
  - The user checks off a spell, unchecks a checked-off one, adds one, edits one, moves one up or down, or removes one.
- **Outcome:** spells show compact rows with square check-off controls, and the controls say "Check off" and "Uncheck". Each row's menu shows its stable spell number. The spell's text and **Edit spell** in its menu both open the Edit spell dialog. The dialog starts with the spell’s saved text and cadence. Choose **Save** to keep both together or **Cancel** to discard both draft changes. Each change shows at once, before the server replies. It makes no model request. Checking off or unchecking a spell updates its checkbox. The notification at the bottom describes the change and offers **Undo** for a check-off, an edit or a removal. Moves and reorders show their result in the passage. If the server refuses it, the change is undone. Undo puts the passage back as it would be without that change, keeping later ones: a spell edited again since keeps its newer text, a spell removed since stays removed, and a spell whose old neighbour was removed since goes back at the end. When nothing that change did is left to undo, Undo says so and changes nothing. A refusal or failure during a page action appears in the bottom notification, with an alert icon and an immediate announcement. A dialog that refuses a save explains the problem in the dialog. Checked-off spells sit under Done, with their count, after the open ones. The owner and accepted members share the spells. Anyone else's grimoire, a pending invitee's or a removed member's included, looks exactly like one that doesn't exist, and they can't change its spells.

## use_case_tasks_panel

- **Intent:** Open a Spells passage directly from a grimoire's Overview.
- **Steps:** Follow the passage's name from Overview.
- **Outcome:** The passage opens with its name as the heading and a search box named for the passage. The user can search or add a spell there.

## use_case_recurring_tasks

The user sets how often a spell repeats when adding or editing it.

- **Prerequisites:** a spell passage in an Active grimoire open to the user, their own or one they are a member of.
- **Steps:** the user opens **Edit spell** from the spell's text or its menu. In the dialog, they open **Repeat** and choose **Repeat daily**, **Repeat weekly**, **Repeat monthly** or **One-off**, then choose **Save**. They can also edit the text in the same save. **Cancel** keeps the saved text and cadence.
- **Outcome:** An enchantment shows a repeat icon, named by its cadence, such as "Repeats weekly". Choosing **One-off** and saving removes the repeat icon. The page confirms the save and offers **Undo**. When the spell's next period starts in the grimoire owner's time zone ([`use_case_set_time_zone`](accounts.md#use_case_set_time_zone)), a checked-off enchantment reads as unchecked again, keeping its text, number and place: a daily enchantment at midnight, a weekly one at midnight on Sunday and a monthly one at midnight on the 1st. A checked-off one-off spell stays checked off. Starting a new period takes back no experience, and checking the spell off again earns it again.
- **Variations:**
  - The user can also set the cadence from **Repeat** beside **Add** in a spell passage's search box, or in the **Add** dialog of a spell passage pinned on Overview. Each visit to the passage starts on **One-off**. In the search box, the hint names the cadence, Add or Enter adds it as an enchantment, and the choice stays after an add and after Escape clears the field. In the Add dialog, Add adds it as an enchantment and closes the dialog, and the next dialog starts on One-off. Undo removes the spell.
  - The user can add an enchantment from its cadence's section on Home, Daily Spells, Weekly Spells or Monthly Spells ([`use_case_home_add_recurring_task`](home.md#use_case_home_add_recurring_task)).
  - The **Repeat** picker is available for spells.
  - A spell checked off this week that changes from daily to weekly stays checked off until Sunday.
  - Midnight is the same for everyone in a shared grimoire: the owner's.
- **Next:**
  - `use_case_daily_streaks`: see how often each enchantment gets done.

## use_case_daily_streaks

The user sees how many days, weeks or months in a row they have checked off each enchantment.

- **Prerequisites:** `use_case_recurring_tasks`.
- **Steps:**
  - On Home, the user finds the spell under its cadence.
- **Outcome:** Home shows the spell’s streak and its recent check-offs. A check-off by any grimoire member counts toward the streak. An open period keeps the previous streak until that period ends. Each day starts at midnight in the grimoire owner’s time zone, each week on Sunday and each month on the 1st.
- **Next:** [Use the enchantment grids on Home](home.md#use_case_home_streaks).
