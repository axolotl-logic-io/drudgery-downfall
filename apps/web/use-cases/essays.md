# Essays

The conventions for these cases are in [the index](README.md#conventions). An Essay is a passage that holds one piece of writing as an outline: named sections, nested as deep as the writer needs, with paragraphs as its leaves. The writer writes one paragraph at a time and cites references from the grimoire's Zotero Collection passages in place. Export flattens the outline into prose with MLA parenthetical citations and a Works Cited list. The Essay glossary, `docs/ESSAY-GLOSSARY.md`, defines the terms. The grimoire owner and grimoire members do everything here; other users can't see or change an essay.

## use_case_create_essay

The user starts an essay in a grimoire.

- **Prerequisites:** [`use_case_open_grimoire`](library-and-grimoires.md#use_case_open_grimoire).
- **Steps:**
  - The user chooses New passage under All passages on Overview.
  - In the dialog, they choose Essay as the passage's kind, then **Next**.
  - They name the essay with its title and choose **Create passage**.
- **Outcome:** the essay appears in All passages on Overview, after the grimoire's other passages, with its word count, and opens to its Essay page. Pinned, it shows its word count and its top-level section names. The new essay is empty, and the page says how to begin: add a section or a paragraph. Grimoire members see Essay in the dialog as well as the owner, and no Zotero connection is needed. The gear in the page header opens **Passage settings**, where the user changes the essay's title, sets its word goal or removes the essay. Saving closes the dialog. An essay can't change to another passage kind, and it stays out of Quick Add and moves. Its pinned card has no Add. Making an essay earns the experience of adding a spell.
- **Next:**
  - `use_case_outline_essay`: lay out the essay's sections.
  - `use_case_write_paragraph`: start writing.

## use_case_outline_essay

The user lays out and reshapes an essay's sections and paragraphs.

- **Prerequisites:** `use_case_create_essay`.
- **Steps:**
  - On the Essay page, they choose **+ Section** and name it, or **+ Paragraph**.
  - They fold and unfold sections.
  - They drag a section or paragraph by its handle at the start of the row. A line above a row places it before that row. A line below a row places it after that row and any rows inside it. An outline around a section places it inside that section.
  - Optional: they open a node's **⋯** menu and choose **Move up**, **Move down**, **Move to section**, **Rename**, **Insert paragraph inside** or **Insert section inside** for a section, **Insert paragraph after** or **Remove**.
- **Outcome:** the outline shows sections by name and paragraphs by their first words. Each paragraph shows its word count. Each section shows the number of paragraphs it contains at any depth, followed by ¶. **Essay total** appears at the top of the outline and shows the essay's word and paragraph counts. **+ Section** and **+ Paragraph** add to the end of the essay. **Insert paragraph inside** and **Insert section inside** add to the end of the section and open it. The name field has focus when a section dialog opens. The paragraph last edited is marked. A dragged or moved node moves at once, with everything inside it, and focus stays on its handle. Mouse, pen, touch and the arrow keys on a focused handle all move nodes. A section can't move into itself. A section name is one line of 1 to 80 characters. Removing a section removes everything in it. **Undo** in the notification bar brings it all back. Folding is for this user and this browser alone. Everyone in the grimoire sees the same outline, after a reload too. A refused move puts the node back and says why. Leaving the page clears that message. Sections and paragraphs earn no experience of their own; writing does, as `use_case_essay_word_count` describes.
- **Next:**
  - `use_case_write_paragraph`: write a paragraph.

## use_case_write_paragraph

The user writes and revises the essay one paragraph at a time.

- **Prerequisites:** `use_case_outline_essay`, or `use_case_create_essay` for a first paragraph.
- **Steps:**
  - They tap a paragraph on the Essay page, or choose **Write** to open the paragraph they last edited.
  - They write the paragraph's prose and choose **Save**.
  - Optional: they paste or drop text into the field. The editor inserts the prose as plain text.
  - Optional: they start a new paragraph with a blank line before saving.
  - Optional: they choose **Join with previous paragraph**.
  - Optional: they choose **Move to section**, pick a section and choose **Save**.
  - They choose **Next** or **Previous** to go on to the next or previous paragraph.
- **Outcome:** the paragraph editor shows the paragraph's section name, its place, such as _¶ 4 / 12_, and its prose in a field. The paragraph's word count appears below the field and updates as they write. It counts prose only. Its dock holds **Previous**, **Context**, **Cite** and **Next**, within reach of the thumb and above the on-screen keyboard. On a wide screen the dock sits under the field. **Save** keeps the prose; a blank line splits it into paragraphs in that place in the section, and the first keeps its citations up to the blank line. Saving a paragraph with no text removes it. **Join with previous paragraph** adds the paragraph's prose and citations to the end of the paragraph before it in its section and removes it; the first paragraph in a section has no Join. **Move to section** moves a saved paragraph to the end of the chosen section, or of the essay, as the Essay page's move does, and keeps any unsaved text in the field. **Previous** and **Next** save any change first, then move through the paragraphs in essay order across sections; the first has no Previous and the last no Next. Leaving the editor with unsaved changes asks whether to save them. A paragraph holds 1 to 10,000 characters. The Essay page's word counts and the essay's day total follow each save.
- **Next:**
  - `use_case_see_paragraph_context`: read the paragraphs around this one.
  - `use_case_insert_citation`: cite a sentence.
  - `use_case_save_paragraph_conflict`: someone else saved the paragraph first.

## use_case_set_essay_goal

The user sets a word goal for the essay and checks progress.

- **Prerequisites:** `use_case_create_essay`.
- **Steps:**
  - On the Essay page, they open **Passage settings** from the gear in the header.
  - They enter a whole number in **Word goal**. The dialog previews the paragraph goal.
  - They choose **Save**.
  - Optional: they clear **Word goal** and save to remove the goals.
- **Outcome:** the Essay page shows progress at the top of the outline, and the Essay tab of the grimoire panel shows it above the day totals. The paragraph goal is the word goal divided by 150 and rounded up. Both goals apply to the whole essay and are visible to everyone who can edit it.

## use_case_see_paragraph_context

The user reads the paragraphs around the one they're writing.

- **Prerequisites:** `use_case_write_paragraph`.
- **Steps:**
  - In the paragraph editor, they choose **Context**.
  - In the sheet, they choose **None**, **Before**, **After**, **Both** or **All paragraphs**.
- **Outcome:** Before shows the paragraph before the one being edited, After shows the paragraph after it, and Both shows both, in essay order, even from another section, each with its section name. All shows every paragraph of the essay, with the one being edited in its place. The other paragraphs are read-only and quieter than the field, with their citations in brackets. Context starts at None, and this browser keeps the choice for every essay. Choosing a context paragraph opens it in the editor, saving any change first, as **Next** does.
- **Next:**
  - `use_case_write_paragraph`: keep writing.

## use_case_save_paragraph_conflict

Two people in the grimoire edit the same paragraph, and the second to save is told.

- **Prerequisites:** `use_case_write_paragraph`, in a shared grimoire.
- **Steps:**
  - Two users open the same paragraph in the editor.
  - The first saves a change, then the second saves theirs.
- **Outcome:** the site refuses the second save and changes nothing. The second user's editor keeps their draft and shows the newer saved text beside it, with the writer's name if available and the time of the save. They can copy from it, then choose **Save anyway** to replace it with their draft, or **Use theirs** to drop their draft. Nothing either user wrote is lost without their choice.

## use_case_insert_citation

The user cites a reference from the grimoire's Zotero Collection passages at a place in a paragraph.

- **Prerequisites:** `use_case_write_paragraph`, and [`use_case_create_zotero_collection_passage`](zotero.md#use_case_create_zotero_collection_passage) in the same grimoire.
- **Steps:**
  - In the paragraph editor, they put the cursor where the citation goes, usually after a sentence.
  - They choose **Cite**.
  - In the sheet, they type part of a reference, such as an author or title word.
  - They choose a reference.
- **Outcome:** the sheet lists the matching references of every Zotero Collection passage in the grimoire as Works Cited entries, grouped by passage, each with its default citation text, such as _(Barry)_. Buried references stay out until the search matches one; then the sheet says how many match and shows them on request. A work in several passages appears once. Choosing a reference closes the sheet and puts its citation at the cursor, shown as its citation text in brackets, such as _[Barry]_. The citation moves with the text around it, and deleting it from the text removes it. Saving the paragraph keeps the citation. Without a Zotero Collection passage in the grimoire, the sheet says that citations come from one and how to make one. Citing earns no experience.
- **Next:**
  - `use_case_edit_citation`: give it a page number, or remove it.
  - `use_case_export_essay`: see the citations in place.

## use_case_edit_citation

The user gives a citation its own citation text, such as a page, or removes it.

- **Prerequisites:** `use_case_insert_citation`.
- **Steps:**
  - In the paragraph editor, they tap a citation.
  - In the sheet, they type its own citation text, such as `Barry 112`, and choose **Done**.
  - Optional: they clear the text to return to the default, choose **Remove**, or choose **Open in Zotero**.
- **Outcome:** the sheet shows the citation's Works Cited entry, its citation text in a field, and its default citation text under it. **Done** shows the new text in the brackets at once, and saving the paragraph keeps it. Own citation text is one line of 1 to 80 characters; clearing it returns the default. **Remove** takes the citation out of the text. **Open in Zotero** opens the work in Zotero. When a [Zotero sync](zotero.md#use_case_sync_zotero_collection_passage) finds that the work left its collection, or its passage is removed, the citation stays and says it is **no longer in Zotero**. It keeps its citation text and Works Cited entry, so it still exports, and the sheet offers **Remove** and a search for a replacement.

## use_case_export_essay

The user turns the essay into readable prose to send or submit.

- **Prerequisites:** `use_case_write_paragraph`.
- **Steps:**
  - They choose **Export** on the Essay page, or **Export** on the Essay tab of the grimoire panel.
  - They choose a tab: **Rich**, **Plain**, **Markdown** or **Word**.
  - Optional: they turn on **Section headings**.
  - They choose **Copy** or **Download**.
- **Outcome:** the Export page shows exactly what the chosen format gives. The essay's title comes first, then every paragraph in outline order. Citations that sit together share one parenthetical with their citation text joined by semicolons, such as _(Daniel 41; Lee)_, and one placed just after a sentence's closing punctuation moves before it, so _sharply. [Barry 112]_ becomes _sharply (Barry 112)._ A Works Cited list follows, with one entry for each cited work in Works Cited order, in italics where Zotero has them. **Section headings** puts each section's name above its paragraphs, at its depth. Sections with no paragraphs are left out, and the page says which. Rich and Plain copy to the clipboard, with and without italics. The notification bar says _Copied_. Markdown downloads a `.md` file, and Word downloads a `.docx` document in MLA format: double-spaced, with a hanging indent for each Works Cited entry. Files are named for the essay's title. When the clipboard is refused, the notification bar says so and the page selects the text to copy by hand. Exporting changes nothing in the essay or in Zotero.

## use_case_essay_tools

The user checks on their writing and keeps time while writing.

- **Prerequisites:** `use_case_create_essay`.
- **Steps:**
  - On the Essay page or in the paragraph editor, they open the grimoire panel from the page header.
  - They choose the **Essay**, **Notes** or **Timer** tab.
- **Outcome:** on an essay's pages the grimoire panel has three tabs. **Essay** comes first and shows the word count, progress toward the essay's goals, the day totals of the last seven grimoire days, and **Export**. **Notes** shows the essay's notes, as `use_case_note_essay` describes. **Timer** shows the current timer for the account, as [`use_case_timer_grimoire_panel`](timer.md#use_case_timer_grimoire_panel) describes. The panel opens as a drawer on a phone and docks on a wide screen. This browser keeps the last tab chosen.
- **Next:**
  - `use_case_export_essay`: export the essay.
  - `use_case_note_essay`: jot down a thought about the essay.

## use_case_note_essay

The user keeps a thought about the essay without putting it in the outline.

- **Prerequisites:** `use_case_essay_tools`.
- **Steps:**
  - They choose the **Notes** tab of the grimoire panel.
  - They choose **Add a note**, write the note and choose **Save note**.
  - Optional: they choose **Edit** on a note, change it and choose **Save note**.
  - Optional: they choose **Delete** on a note.
- **Outcome:** the tab lists the essay's notes newest first, each with the date it was added. A note is 1 to 4000 characters on one or more lines. **Cancel** or Escape closes the field without saving. **Delete** removes the note at once. Everyone who can edit the essay sees the same notes, after a reload too. When the essay or the note is gone, the site refuses the save and says so. Notes earn no experience, don't count toward the word count, and stay out of Export.

## use_case_sprint_words

The user writes in timed sprints and sees how many words each sprint gave.

- **Prerequisites:** `use_case_write_paragraph` and a running [current timer](timer.md#use_case_current_timer).
- **Steps:**
  - During a work period, they write and save paragraphs.
  - The work period ends and a break begins.
- **Outcome:** during Work, the Timer shows the sprint's words so far under the countdown, such as _+140 words this sprint_, and it follows each save. During Break, it shows the words of the sprint just ended, such as _+212 words_. Sprint words count only the user's own saves, and they are net: words cut during the sprint lower them, and they can be below zero, shown with a minus sign. The grimoire panel counts the user's saves in the grimoire's essays. The Timer page counts their saves in every essay open to them. A save counts in the sprint during which the site received it. The Timer lists the day's sprints that had writing, in order, each with its time and sprint words; the day is the grimoire's grimoire day in the grimoire panel and the user's time zone on the Timer page. A sprint that had writing today shows its full net words, even if it started before midnight. After a schedule change, earlier saves still count in the Work periods the user followed when those saves arrived. A user with no essay sees no sprint words. Sprint words earn no experience of their own.

## use_case_essay_word_count

The user's writing counts like a tally and earns experience.

- **Prerequisites:** `use_case_write_paragraph`.
- **Steps:**
  - They write and save paragraphs over several grimoire days.
  - They open the Essay tab of the grimoire panel.
- **Outcome:** the word count counts the words of the essay's paragraphs; section names and citations don't count. The essay's day total for a grimoire day is how far its word count rose or fell from the end of the previous grimoire day, shown with its sign, such as _+412_ or _−40_. Each time a save lifts the essay's highest day total for the day past a new hundred, the user who saved earns 1 experience for each hundred passed, as a **Writing** event. Words cut take no experience back, and words cut and written again earn nothing until the day total passes its highest point that day. Days are the grimoire owner's grimoire days. The Essay tab shows the word count and day totals for the last seven grimoire days. Profile's Events counts Writing with the other kinds.

When a save raises the essay's highest total for the grimoire day, the gain also counts toward the writer's word goal in a fight that covers the essay. Saves made during the fight can hit the monster. Each 100 words deal 2 damage against Draugr or Lich. Smaller gains deal fractional damage. See [Badlands fight](fights.md#use_case_badlands_fight).
