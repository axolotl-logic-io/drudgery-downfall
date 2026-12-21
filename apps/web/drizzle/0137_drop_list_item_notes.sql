-- Task notes are retired: no build reads or writes list_item_notes, so the
-- table goes with any notes left in it.
DROP TABLE "list_item_notes" CASCADE;
