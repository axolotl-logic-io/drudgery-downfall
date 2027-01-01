-- A goal needs a why, but goals from before that rule can lack one. This gives
-- them a text that asks for it, and never changes a why that someone wrote.
UPDATE "goals" SET "starting_context" = 'Fill me in' WHERE coalesce(btrim("starting_context"), '') = '';
